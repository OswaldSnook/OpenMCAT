import { beforeEach, expect, test } from "bun:test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SCIENCE_PASSAGES } from "../content/more.ts";
process.env.OPENMCAT_DATA ??= mkdtempSync(join(tmpdir(), "openmcat-plan-")); process.env.OPENMCAT_NO_SEED = "1"; // never touch the real study data
const { db, dayStart, isoDay, setMeta } = await import("../server/db.ts"), P = await import("../server/practice.ts"), plan = await import("../server/plan.ts"), { checkSpec } = await import("../server/visual-specs.ts");
const inDays = (n: number) => { const d = new Date(dayStart()); d.setDate(d.getDate() + n); return isoDay(d); };
const setup = (days: number, hours = "3", week = "1,2,3,4,5,6") => { setMeta("exam_date", inDays(days)); setMeta("hours_per_day", hours); setMeta("study_days", week); plan.buildPlan(); return plan.getPlan(); };
beforeEach(() => { for (const t of ["plan", "plan_done", "attempts", "quizzes", "mistakes"]) db.run(`DELETE FROM ${t}`); });

test("plan: covers every study day, rests the day before, and keeps late days free of full exams", () => {
  const p = setup(84), exams = p.filter((d) => d.items.some((i: any) => i.kind === "exam")).map((d) => d.day);
  expect(p.at(-1)).toMatchObject({ day: inDays(84), phase: "Exam day" }); expect(p.at(-2)).toMatchObject({ day: inDays(83), phase: "Rest" });
  expect(p.slice(0, -2).every((d) => new Date(`${d.day}T12:00`).getDay() !== 0)).toBe(true);
  expect(exams.length).toBeGreaterThanOrEqual(5); expect(exams.every((d) => d <= inDays(79))).toBe(true);
  expect(p.map((d) => d.phase)).toContain("Learn"); expect(p.map((d) => d.phase)).toContain("Final review");
});
test("plan: ordinary days fit the hours the student has", () => {
  for (const h of ["1", "2", "3", "6"]) for (const d of setup(60, h)) if (!d.items.some((i: any) => i.kind === "exam")) expect(d.items.reduce((s: number, i: any) => s + i.minutes, 0)).toBeLessThanOrEqual(+h * 60 + 20);
});
test("plan: very short and past dates do not break it", () => {
  expect(setup(1).map((d) => d.phase)).toContain("Exam day"); expect(setup(2).length).toBeGreaterThan(1); expect(setup(0)).toEqual([]); expect(setup(-3)).toEqual([]);
});
test("plan: a finished item stays finished, and past days cannot be rewritten", () => {
  const d = setup(40)[0]!; plan.setDone(d.day, "cards", true); plan.buildPlan();
  expect(plan.getPlan(d.day, d.day)[0]!.items.find((i: any) => i.key === "cards")!.done).toBe(true);
  expect(() => plan.setDay(inDays(-1), [{ title: "x", minutes: 5 }])).toThrow();
});

const make = () => P.addQuestions([0, 1, 2].map((n) => ({ category: "1A", stem: `Timed ${n} ${Math.random()}`, choices: ["a", "b", "c", "d"], answer: n })), "test");
test("timed block: marked only at the end, blanks count as missed, and submitting twice changes nothing", () => {
  const ids = make(), id = P.createQuiz("Block", ids, null, 5), state = { answers: { [ids[0]!]: 0, [ids[1]!]: 3 }, times: { [ids[0]!]: 1000 }, flags: [], unsure: [], strikes: {}, marks: {}, left: 100, at: 0 };
  P.saveState(id, state); expect(P.getQuiz(id).attempts.length).toBe(0); expect(P.getQuiz(id).state.answers).toEqual(state.answers);
  P.submitExam(id, state); P.submitExam(id, state);
  const z = P.getQuiz(id); expect(z.attempts.map((a: any) => a.correct)).toEqual([1, 0, 0]); expect(z.attempts[2].choice).toBeNull();
  expect((db.query("SELECT count(*) n FROM mistakes").get() as any).n).toBe(2);
});
test("redo: missed and unsure questions return after a day, then leave after three sure answers", () => {
  const [a, b, c] = make() as [number, number, number], day = 864e5, put = (q: number, ok: number, ago: number, unsure = 0) => db.query("INSERT INTO attempts(question_id,choice,correct,ms,ts,unsure) VALUES(?,0,?,0,?,?)").run(q, ok, Date.now() - ago * day, unsure);
  put(a, 0, 2); put(b, 1, 2, 1); put(c, 1, 2); expect(P.redoQueue().due.sort()).toEqual([a, b].sort());
  put(a, 1, 0); expect(P.redoQueue()).toEqual({ due: [b], waiting: 1 });
  put(b, 1, 0); put(b, 1, 0); put(b, 1, 0); expect(P.redoQueue()).toEqual({ due: [], waiting: 1 });
});
test("plan: never asks for more questions than a topic has, and one CARS passage is enough", () => {
  const made = P.addQuestions([...Array(3).keys()].map((n) => ({ category: "5C", stem: `Few ${n} ${Math.random()}`, choices: ["a", "b"], answer: 0 })), "test"), pass = P.addQuestions([0, 1, 2, 3].map((n) => ({ category: "CARS", stem: `Passage ${n} ${Math.random()}`, choices: ["a", "b"], answer: 0 })), "test");
  try {
    const have = P.inBank()["5C"]!, asks = setup(84).flatMap((d) => d.items).filter((i: any) => i.kind === "questions" && i.category === "5C"); expect(asks.length).toBeGreaterThan(0); expect(asks.every((i: any) => i.count <= have)).toBe(true);
    const day = isoDay(dayStart()), done = (k: string) => plan.getPlan(day, day)[0]!.items.find((i: any) => i.kind === k)!.done;
    plan.setDay(day, [{ kind: "questions", title: "Old plan", minutes: 40, category: "5C", count: 60 }, { kind: "cars", title: "CARS passage", minutes: 20, category: "CARS", count: 5 }]);
    expect(plan.getPlan(day, day)[0]!.items[0]).toMatchObject({ count: have, done: false });
    const all = P.pickQuestions({ category: "5C", count: 60 }); expect(all.length).toBe(have); for (const q of all) { expect(done("questions")).toBe(false); P.answer(null, q, 0); } expect(done("questions")).toBe(true);
    for (const q of pass) { expect(done("cars")).toBe(false); P.answer(null, q, 0); } expect(done("cars")).toBe(true);
  } finally { for (const q of [...made, ...pass]) { db.query("DELETE FROM attempts WHERE question_id=?").run(q); db.query("DELETE FROM questions WHERE id=?").run(q); } }
});
test("visuals: broken specs are refused with a reason", () => {
  const n = [{ id: "a", label: "A" }, { id: "b", label: "B" }];
  expect(checkSpec("diagram", { nodes: n, edges: [{ from: "a", to: "b" }] })).toBeTruthy(); expect(() => checkSpec("diagram", { nodes: n, edges: [{ from: "a", to: "z" }] })).toThrow("not a node id");
  expect(() => checkSpec("compare", { columns: ["x", "y"], rows: [{ label: "r", cells: ["1"] }] })).toThrow("2 cells"); expect(() => checkSpec("figure", { kind: "line", series: [{ points: [{ x: 1, y: "two" }] }] })).toThrow("numeric y"); expect(() => checkSpec("structure", { structure: "nope" })).toThrow("Choose one of");
});
test("figures: error bars and marks must be explained, and the built-in passages explain theirs", () => {
  const f = (point: any, more: any = {}) => ({ kind: "bar", x_label: "Group", y_label: "Rate", series: [{ label: "A", points: [{ x: "Control", y: 1 }, { x: "Drug", y: 2, ...point }] }], source: "Invented for practice", ...more });
  expect(checkSpec("figure", f({}))).toBeTruthy(); expect(checkSpec("figure", f({ error: 0, mark: "" }))).toBeTruthy();
  expect(() => checkSpec("figure", f({ error: 0.2 }))).toThrow("error bars show"); expect(() => checkSpec("figure", f({ error: 0.2 }, { error_bars: " ", caption: "Rate by group." }))).toThrow("error bars show");
  expect(checkSpec("figure", f({ error: 0.2 }, { error_bars: "standard error" }))).toBeTruthy(); expect(checkSpec("figure", f({ error: 0.2 }, { caption: "Bars are mean ± SEM." }))).toBeTruthy();
  expect(() => checkSpec("figure", f({ mark: "*" }))).toThrow('what "*" means'); expect(checkSpec("figure", f({ mark: "*" }, { mark_means: "* p < 0.05 against control" }))).toBeTruthy();
  for (const p of SCIENCE_PASSAGES) expect(checkSpec("figure", p.figure)).toBeTruthy();
});
test("charts: every series has its own shape, line style and pattern", async () => {
  const { shape } = await import("../web/src/plot.tsx"), css = await Bun.file(new URL("../web/src/styles.css", import.meta.url)).text(), five = [1, 2, 3, 4, 5];
  expect(new Set(five.map((n) => shape(n, 50, 50, 5))).size).toBe(5); for (const n of five) expect(shape(n, 50, 50, 5)).not.toContain("NaN");
  expect(new Set(five.slice(1).map((n) => css.match(new RegExp(`\\.d${n}\\{stroke-dasharray:([^;}]+)`))?.[1])).size).toBe(4); expect(css).not.toContain(".d1{");
});
