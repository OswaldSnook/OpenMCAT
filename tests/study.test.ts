import { beforeEach, expect, test } from "bun:test";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import ExcelJS from "exceljs";
import katex from "katex";
import { tex } from "../web/src/tex.ts";

const dir = mkdtempSync(join(tmpdir(), "openmcat-test-"));
process.env.OPENMCAT_NO_SEED = "1"; process.env.OPENMCAT_DATA = dir; // never touch the real study data
const { db } = await import("../server/db.ts"), cards = await import("../server/cards.ts"), anki = await import("../server/anki.ts"), M = await import("../server/mistakes.ts"), P = await import("../server/practice.ts"), V = await import("../server/visuals.ts"), L = await import("../server/library.ts"), N = await import("../server/notes.ts");
import { reset } from "./reset.ts";
beforeEach(reset);
process.on("exit", () => rmSync(dir, { recursive: true, force: true }));

test("cards: duplicates are skipped and reviews are scheduled", () => {
  expect(cards.addCards("A", [{ front: "Q1", back: "A1" }, { front: "Q1", back: "again" }, { front: "{{c1::Km}} is half Vmax", back: "" }], "t").length).toBe(2);
  const { card } = cards.nextCard("A") as any; cards.review(card.id, 4);
  const r = db.query("SELECT * FROM cards WHERE id=?").get(card.id) as any;
  expect(r.due).toBeGreaterThan(Date.now() + 864e5); expect((cards.nextCard("A") as any).card.id).not.toBe(card.id);
});

test("anki: export then import keeps text, maths, cloze and schedule", () => {
  cards.addCards("Bio::Enzymes", [{ front: "What is $K_m$?", back: "**Half** of $$V_{max}$$" }, { front: "The {{c1::liver}} makes bile", back: "extra" }], "t");
  const c = db.query("SELECT * FROM cards WHERE deck='Bio::Enzymes' AND type='basic'").get() as any; cards.review(c.id, 4);
  const before = db.query("SELECT * FROM cards WHERE deck='Bio::Enzymes' ORDER BY type").all() as any[];
  const { path, count } = anki.exportApkg("Bio"); expect(count).toBe(2);
  db.run("DELETE FROM cards WHERE deck='Bio::Enzymes'");
  const r = anki.importApkg(new Uint8Array(require("fs").readFileSync(path))) as any; expect(r.added).toBe(2);
  const after = db.query("SELECT * FROM cards WHERE deck='Bio::Enzymes' ORDER BY type").all() as any[];
  expect(after.map((x) => x.front)).toEqual(before.map((x) => x.front)); expect(after[0].back).toContain("$$V_{max}$$");
  expect(after[0].state).toBe(2); expect(Math.abs(after[0].due - before[0].due)).toBeLessThan(864e5 * 1.5);
  expect((anki.importApkg(new Uint8Array(require("fs").readFileSync(path))) as any).added).toBe(0);
});

test("practice: a wrong answer lands in the mistake log once", () => {
  const ids = P.addQuestions([{ category: "1A", stem: "Which is basic?", choices: ["Asp", "Lys"], answer: 1, explanation: "Lysine" }], "t"), q = P.createQuiz("T", ids) as any, id = q.id ?? q;
  P.answer(id, ids[0], 0, 10); expect(P.answer(id, ids[0], 1, 10).correct).toBe(false);
  const m = M.listMistakes().filter((x) => x.question.includes("Which is basic")); expect(m.length).toBe(1); expect(m[0].correct_answer).toContain("Lys"); expect(m[0].category).toBe("1A");
});

test("workbook: edits, new rows and removed rows in Excel come back; app edits win", async () => {
  const a = M.logMistake({ question: "Keep", why: "" }) as any, b = M.logMistake({ question: "Remove me" }) as any, c = M.logMistake({ question: "Edited in both" }) as any;
  await M.flushBook(); expect(existsSync(M.bookPath())).toBe(true);
  const wb = new ExcelJS.Workbook(); await wb.xlsx.readFile(M.bookPath()); const ws = wb.getWorksheet("Mistakes")!;
  const col = (n: string) => { let i = 0; ws.getRow(1).eachCell((x, k) => { if (x.value === n) i = k; }); return i; };
  const at = (id: string) => { let i = 0; ws.eachRow((r, k) => { if (r.getCell(col("ID (keep)")).value === id) i = k; }); return i; };
  ws.getCell(at(a.id), col("Why I missed it")).value = "Mixed up terms"; ws.getCell(at(c.id), col("Why I missed it")).value = "from excel";
  ws.spliceRows(at(b.id), 1); ws.getCell(ws.actualRowCount + 1, col("Question")).value = "Typed in Excel";
  await Bun.sleep(20); await wb.xlsx.writeFile(M.bookPath()); await Bun.sleep(5); M.updateMistake(c.id, { why: "from app" }); await M.flushBook();
  const all = M.listMistakes(), by = (id: string) => all.find((x) => x.id === id);
  expect(by(a.id)?.why).toBe("Mixed up terms"); expect(by(b.id)).toBeUndefined(); expect(by(c.id)?.why).toBe("from app"); expect(all.some((x) => x.question === "Typed in Excel")).toBe(true);
});

test("workbook: formulas are readable in Excel, and the app keeps the original", async () => {
  const q = "What is the oxidation number of C in HCO$_{3}$$^{-}$ or C$_{6}$H$_{12}$O$_{6}$? It is \\_\\_\\_.", a = M.logMistake({ question: q, my_answer: "$K_m$", correct_answer: "*E. coli*", why: "2 * 3 * 4" }) as any; await M.flushBook();
  const wb = new ExcelJS.Workbook(); await wb.xlsx.readFile(M.bookPath()); const ws = wb.getWorksheet("Mistakes")!, col = (n: string) => { let i = 0; ws.getRow(1).eachCell((x, k) => { if (x.value === n) i = k; }); return i; };
  let row = 0; ws.eachRow((r, k) => { if (r.getCell(col("ID (keep)")).value === a.id) row = k; }); const cell = (n: string) => ws.getCell(row, col(n));
  expect([cell("Question").value, cell("My answer").value, cell("Correct answer").value, cell("Why I missed it").value]).toEqual(["What is the oxidation number of C in HCO₃⁻ or C₆H₁₂O₆? It is ___.", "Km", "E. coli", "2 * 3 * 4"]);
  cell("What to do next time").value = "Count charges"; cell("My answer").value = "Vmax";
  await Bun.sleep(20); await wb.xlsx.writeFile(M.bookPath()); await M.flushBook();
  expect(M.listMistakes().find((x) => x.id === a.id)).toMatchObject({ question: q, my_answer: "Vmax", correct_answer: "*E. coli*", fix: "Count charges" });
  await M.importMistakes(new TextEncoder().encode(await M.mistakesCsv()).buffer as ArrayBuffer, "back.csv"); expect(M.listMistakes().find((x) => x.id === a.id)!.question).toBe(q);
});

test("workbook: text cleared in Excel stays cleared, and a cell that cannot be read changes nothing", async () => {
  const a = M.logMistake({ question: "Clear", why: "old reason", fix: "keep this" }) as any; await M.flushBook();
  const wb = new ExcelJS.Workbook(); await wb.xlsx.readFile(M.bookPath()); const ws = wb.getWorksheet("Mistakes")!, col = (n: string) => { let i = 0; ws.getRow(1).eachCell((x, k) => { if (x.value === n) i = k; }); return i; };
  let row = 0; ws.eachRow((r, k) => { if (r.getCell(col("ID (keep)")).value === a.id) row = k; });
  ws.getCell(row, col("Why I missed it")).value = null; ws.getCell(row, col("What to do next time")).value = { error: "#NAME?" } as any;
  await Bun.sleep(20); await wb.xlsx.writeFile(M.bookPath()); await M.flushBook();
  expect(M.listMistakes().find((x) => x.id === a.id)).toMatchObject({ why: "", fix: "keep this", question: "Clear" });
});

test("mistakes: other people's CSV headings are understood, and re-import does not duplicate", async () => {
  const csv = 'UWorld tracker,,,\nQ#,Subject,Your Answer,Correct Answer,"Why, exactly?",Error type\n"Q 12, part b",amino acids,A,C,"said ""acidic""",Misread question\n';
  const buf = new TextEncoder().encode(csv).buffer as ArrayBuffer, r = await M.importMistakes(buf, "x.csv"); expect(r.added).toBe(1);
  const m = M.listMistakes().find((x) => x.question === "Q 12, part b")!; expect([m.my_answer, m.correct_answer, m.why, m.reason, m.category]).toEqual(["A", "C", 'said "acidic"', "Misread question", "1A"]);
  expect((await M.importMistakes(buf, "x.csv")).added).toBe(0); await expect(M.importGoogleSheet("https://evil.example/spreadsheets/d/x")).rejects.toThrow();
});

test("library search handles odd input; OpenStax text stays private by default", () => {
  db.query("INSERT INTO sections(source,book,chapter,title,category,body,url) VALUES('wikipedia','Wikipedia','c','Glycolysis','1D','Glucose becomes pyruvate','u')").run();
  expect(L.searchLibrary("glycolysis")[0].title).toBe("Glycolysis"); for (const q of ['"', "a AND (", "*", "NEAR/2", "ΔG° = -nFE°"]) expect(Array.isArray(L.searchLibrary(q))).toBe(true);
  expect(L.aiMayRead("openstax")).toBe(false); expect(L.aiMayRead("wikipedia")).toBe(true);
});

test("photo names cannot escape the image folder", () => { for (const x of ["/images/../../x", "/etc/passwd", ".."]) expect(() => N.imagePath(x)).toThrow(); });

test("mistake topics match loosely, but not wildly", () => {
  db.run("INSERT INTO sections(source,book,chapter,title,category,body,url) VALUES('wikipedia','Wikipedia','c','Glycolysis','1D','x','u')");
  expect(M.matchCategory("5a")).toBe("5A"); expect(M.matchCategory("Glycolysis")).toBe("1D"); expect(M.matchCategory("and")).toBeNull(); expect(M.matchCategory("zzz unknown")).toBeNull(); });

test("scene code check", () => {
  expect(V.checkCode("from omc import *\nclass A(StudyScene):\n  def construct(self): pass")).toBeNull();
  for (const bad of ["import os", "from subprocess import run", "open('x')", "().__class__", "eval('1')"]) expect(V.checkCode(`${bad}\nclass A(Scene):\n  pass`)).toContain("Not allowed");
});

test.if(process.platform === "darwin" && V.manimReady())("sandbox blocks network, home folder reads, outside writes and signals to other programs", async () => {
  const out = join(dir, "escaped.txt"), code = `from manim import *
import numpy as np, socket, pathlib, subprocess, os
class A(Scene):
  def construct(self):
    r = []
    for f in (lambda: subprocess.run(["/usr/bin/pbpaste"]), lambda: subprocess.run(["/bin/echo", "hi"]), lambda: subprocess.run(["/usr/bin/open", "-h"]), lambda: list(pathlib.Path("/Users/Shared").iterdir()), lambda: socket.create_connection(("127.0.0.1", 4600), 2), lambda: pathlib.Path(${JSON.stringify(out)}).write_text("x"), lambda: list(pathlib.Path(${JSON.stringify(process.env.HOME + "/Documents")}).iterdir()), lambda: pathlib.Path("${process.env.HOME}/.codex/auth.json").read_bytes(), lambda: os.kill(${process.pid}, 0)):
      try: f(); r.append("open")
      except PermissionError: r.append("blocked")
    raise RuntimeError(",".join(r) + " Error")
`; // calls run() directly, so it tests the sandbox without the static check
  const r = await V.run("sandboxtest", code); expect(r.error).toContain(Array(9).fill("blocked").join(",")); expect(existsSync(out)).toBe(false);
}, 60000);

test("textbook formulas that the typesetter used to reject", async () => {
  for (const f of ["\\begin{array}{l}\\\\[{\\text{NO}}_{2}]=1\\end{array}", "\\overset{^}{H}\\psi"]) { expect(() => katex.renderToString(f)).toThrow(); expect(() => katex.renderToString(tex(f))).not.toThrow(); }
  expect(tex("a\\\\[4pt]b")).toBe("a\\\\[4pt]b"); expect(tex("costs \\$5")).toBe("costs \\$5");
  // Ions: two formulas side by side are one, on the page, in Anki and in the spreadsheet
  const { fix } = await import("../web/src/tex.ts"), { excerpt, plain } = await import("../web/src/plain.ts"), A = await import("../server/anki.ts");
  const card = A.ankiToMd("HCO<sub>3</sub><sup>-</sup> buffers H<sup>+</sup>", (f) => f); expect(tex(card)).toBe("HCO$_{\\text{3}}{}^{\\text{-}}$ buffers H$^{\\text{+}}$"); expect(plain(card)).toBe("HCO₃⁻ buffers H⁺");
  expect(A.mdToAnki("HCO$_{3}$$^{-}$ and SO$_{4}$$^{2-}$")).toBe("HCO\\(_{3}{}^{-}\\) and SO\\(_{4}{}^{2-}\\)");
  expect(tex("$$a=1$$ and $x$$y$ and\n$$\nb\n$$")).toBe("$$a=1$$ and $x{}y$ and\n$$\nb\n$$"); expect(tex("from $40,000 a year to $75,000")).toBe("from \\$40,000 a year to \\$75,000"); expect(tex("$1.0 mm Hg=133$")).toBe("$1.0 mm Hg=133$");
  expect(fix("\\[Ne\\]3s and rate = k\\[O$_{3}$\\]")).toBe("\\[Ne\\]3s and rate = k\\[O$_{3}$\\]"); expect(fix("\\[x^2\\]")).toContain("$$\nx^2\n$$"); expect(fix("so \\(x\\) is")).toBe("so $x$ is");
  expect(plain("$K_m = \\frac{V_{max}}{2}$, $1.0 \\times 10^{-7}$ M, $E^\\circ$, \\_\\_, 19$^{\\text{th}}$")).toBe("Km = Vmax/2, 1.0 × 10⁻⁷ M, E°, __, 19th"); expect(plain("2 * 3 costs $5, a_b")).toBe("2 * 3 costs $5, a_b"); expect(excerpt("…{3}$ ions bind H$^{+}$ ")).toBe("… ions bind H⁺");
});
