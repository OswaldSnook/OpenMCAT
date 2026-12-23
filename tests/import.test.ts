// Mistake trackers students already keep, and UWorld question IDs
import { beforeAll, beforeEach, expect, test } from "bun:test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
process.env.OPENMCAT_NO_SEED = "1"; process.env.OPENMCAT_DATA ??= mkdtempSync(join(tmpdir(), "omc-import-"));
let M: typeof import("../server/mistakes.ts"), Y: typeof import("../server/sync.ts"), db: any;
beforeAll(async () => { M = await import("../server/mistakes.ts"); Y = await import("../server/sync.ts"); ({ db } = await import("../server/db.ts")); });
import { reset } from "./reset.ts";
beforeEach(reset);
const csv = (s: string) => new TextEncoder().encode(s).buffer as ArrayBuffer;

test("a UWorld-style tracker: IDs, right answers skipped, topics matched", async () => {
  const r = await M.readSheet(csv("My UWorld log,,,,\nQID,Date,Topic,Correct?,Reason missed,What I will do next time\n401234,12/1/2026,5E,No,Misread question,Read the axis\n401235,12/1/2026,5E,Yes,,\n401236,12/2/2026,Zorbology,No,Content gap,\n"), "t.csv");
  expect(r.length).toBe(2);
  expect(r[0]).toMatchObject({ question: "Question 401234", category: "5E", reason: "Misread question", fix: "Read the axis" });
  expect(r[1].source).toContain("Zorbology");
});
test("a column called ID that is not ours becomes the question", async () => {
  expect((await M.readSheet(csv("ID,Subject,Why I got it wrong\n12,1A,Forgot pKa\n"), "t.csv"))[0]).toMatchObject({ question: "Question 12", why: "Forgot pKa" });
});
test("question text and ID together", async () => {
  expect((await M.readSheet(csv("Question ID;Question;Answer I chose;Correct answer\n88;What is Km?;A;B\n"), "t.csv"))[0]).toMatchObject({ question: "What is Km?", source: "question 88", my_answer: "A", correct_answer: "B" });
});
test("unclear columns ask instead of guessing", async () => {
  const e: any = await M.readSheet(csv("Foo,Bar\nWhat is ATP?,Energy\n"), "t.csv").catch((x) => x);
  expect(e.columns).toEqual(["Foo", "Bar"]); expect(e.sample).toEqual([["What is ATP?", "Energy"]]);
  expect((await M.readSheet(csv("Foo,Bar\nWhat is ATP?,Energy\n"), "t.csv", { question: "Foo", why: "Bar" }))[0]).toMatchObject({ question: "What is ATP?", why: "Energy" });
});
test("a refreshed sheet keeps edits made here and updates changed rows", async () => {
  const one = "Question,Topic,Why\nWhat is Ka?,5A,Forgot\nWhat is Kb?,5A,Guess\n";
  expect(await M.importMistakes(csv(one), "s.csv", undefined, "k")).toMatchObject({ added: 2, updated: 0 });
  const id = db.query("SELECT id FROM mistakes WHERE question='What is Ka?'").get().id; M.updateMistake(id, { status: "Fixed", why: "My own note" });
  expect(await M.importMistakes(csv(one), "s.csv", undefined, "k")).toMatchObject({ added: 0, updated: 0 });
  expect(db.query("SELECT why,status FROM mistakes WHERE id=?").get(id)).toEqual({ why: "My own note", status: "Fixed" });
  expect(await M.importMistakes(csv(one.replace("Guess", "Mixed up acid and base") + "What is Kw?,5A,New\n"), "s.csv", undefined, "k")).toMatchObject({ added: 1, updated: 1 });
});
test("Google Sheets links in every common form", () => {
  const id = "1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms", x = `https://docs.google.com/spreadsheets/d/${id}/export?format=csv`;
  expect(M.sheetUrl(`https://docs.google.com/spreadsheets/d/${id}/edit?usp=sharing`).url).toBe(x);
  expect(M.sheetUrl(` docs.google.com/spreadsheets/u/1/d/${id}/edit#gid=55 `).url).toBe(`${x}&gid=55`);
  expect(M.sheetUrl(`https://docs.google.com/spreadsheets/d/e/2PACX-1vAbc_d/pubhtml?gid=3`).url).toBe("https://docs.google.com/spreadsheets/d/e/2PACX-1vAbc_d/pub?output=csv&single=true&gid=3");
  for (const bad of ["https://evil.example/spreadsheets/d/" + id, "https://drive.google.com/file/d/x", "hello"]) expect(() => M.sheetUrl(bad)).toThrow();
});
test("UWorld IDs from pasted results", () => {
  expect(Y.parseIds("1 - 401234  Biochemistry  Incorrect  45% 80 sec\n2 - 401300 Biology Correct 60%\n3 - 309999 Omitted")).toEqual(["401234", "309999"]);
  expect(Y.parseIds("401234, 309999 401234\n555555")).toEqual(["401234", "309999", "555555"]);
  expect(Y.tagIds("#AK_MCAT_v2::#UWorld::401234")).toBe("401234"); expect(Y.tagIds("#AK_MCAT_v2::#Kaplan::401234")).toBe(null);
});
