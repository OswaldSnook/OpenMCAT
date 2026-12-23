// Day-by-day study plan. Built from the exam date, free days and hours, then stored so finished days never move.
import { db, dayStart, getMeta, isoDay } from "./db.ts";
import { CATEGORIES } from "../content/outline.ts";
import { counts } from "./cards.ts";
import { inBank, mastery, redoQueue } from "./practice.ts";

export type Item = { key: string; kind: "cards" | "learn" | "questions" | "cars" | "redo" | "exam" | "review" | "rest" | "custom"; title: string; category?: string; count?: number; minutes: number };
export type Day = { day: string; phase: string; items: Item[] };
// What a task can really ask for. A CARS passage has four or five questions, so four is enough.
const reach = (i: { kind?: string; category?: string; count?: number }, bank: Record<string, number>) => (i.kind === "cars" ? Math.min(i.count ?? 4, 4) : Math.min(i.count ?? 5, bank[i.category!] || Infinity));
const add = (d: string, n: number) => { const x = new Date(`${d}T12:00`); x.setDate(x.getDate() + n); return isoDay(x); };
const weekday = (d: string) => new Date(`${d}T12:00`).getDay();
export const studyDays = () => new Set((getMeta("study_days") || "1,2,3,4,5,6").split(",").map(Number));
export const daysLeft = () => { const e = getMeta("exam_date"); return e ? Math.round((+new Date(`${e}T12:00`) - +new Date(`${isoDay(dayStart())}T12:00`)) / 864e5) : null; };

export function buildPlan() {
  const today = isoDay(dayStart()), exam = getMeta("exam_date"), left = daysLeft();
  db.query("DELETE FROM plan WHERE day>=?").run(today);
  if (!exam || left == null || left < 1) return;
  const mask = studyDays(), minutes = Math.max(30, Math.min(720, Number(getMeta("hours_per_day") || 3) * 60)), days: string[] = [];
  for (let i = 0; i < Math.min(left, 400); i++) { const d = add(today, i); if (mask.has(weekday(d)) || i === left - 1) days.push(d); }
  const n = days.length, before = days[n - 1], work = left > 1 ? days.filter((d) => d !== add(exam, -1)) : days;

  // Full practice exams: one cold baseline, the rest spread over the last 60 percent, none in the final four days
  const exams = new Map<string, string>(), usable = work.filter((d) => +new Date(`${exam}T12:00`) - +new Date(`${d}T12:00`) >= 5 * 864e5);
  if (minutes >= 90 && usable.length >= 10) {
    if (left >= 28) exams.set(usable[Math.min(1, usable.length - 1)], "Baseline practice exam");
    const want = Math.max(1, Math.min(6, Math.floor(left / 12))), from = Math.floor(usable.length * (left >= 28 ? 0.4 : 0.25));
    for (let i = 0; i < want; i++) exams.set(usable[Math.round(from + ((usable.length - 1 - from) * (i + 1)) / want)], `Practice exam ${i + 1}`);
  }
  // Topics in order of need, alternating sections so practice stays mixed
  const need = mastery().filter((c) => c.section !== "CARS").map((c) => ({ ...c, need: c.weight * (1.6 - c.estimate) * (c.confidence === 1 ? 1.5 : c.confidence === 3 ? 0.6 : 1) }));
  const by = ["BB", "CP", "PS"].map((s) => need.filter((c) => c.section === s).sort((a, b) => b.need - a.need));
  const order: typeof need = []; while (by.some((x) => x.length)) for (const x of by) { const c = x.shift(); if (c) order.push(c); }
  const bank = inBank(); let t = 0; const next = () => order[t++ % order.length];

  const ins = db.query("INSERT OR REPLACE INTO plan VALUES(?,?,?)"); let reviewNext: string | null = null;
  const learnDays = work.length * 0.45, practiceDays = work.length * 0.82;
  work.forEach((d, i) => {
    const phase = i < learnDays ? "Learn" : i < practiceDays ? "Practice" : "Final review", items: Item[] = [], ex = exams.get(d);
    const cards = Math.round(Math.min(45, Math.max(10, minutes * 0.2)) / 5) * 5; let room = minutes - cards;
    items.push({ key: "cards", kind: "cards", title: "Review flashcards", minutes: cards });
    if (ex) { items.push({ key: "exam", kind: "exam", title: ex, minutes: 450 }); ins.run(d, phase, JSON.stringify(items)); reviewNext = ex; return; }
    if (reviewNext) { const m = Math.round(Math.min(room * 0.7, 180) / 5) * 5; items.push({ key: "review", kind: "review", title: `Go over ${reviewNext.toLowerCase()}`, minutes: m }); room -= m; reviewNext = null; }
    if (room >= 25) { items.push({ key: "cars", kind: "cars", title: "CARS passage", category: "CARS", minutes: 20 }); room -= 20; }
    if (room >= 25) { items.push({ key: "redo", kind: "redo", title: "Redo missed questions", minutes: 15 }); room -= 15; }
    const block = phase === "Learn" ? 70 : 45, seen = new Set<string>();
    for (let k = 0; k < 4 && room >= 25; k++) {
      const c = next(); if (seen.has(c.id)) break; seen.add(c.id);
      const m = Math.min(room, block), learn = phase === "Learn" ? Math.round((m * 0.5) / 5) * 5 : 0, q = Math.min(bank[c.id] || Infinity, Math.max(5, Math.min(25, Math.round((m - learn) / 2.6 / 5) * 5))), qm = Math.max(5, Math.round((q * 2.6) / 5) * 5);
      if (learn) items.push({ key: `learn-${c.id}`, kind: "learn", title: c.title, category: c.id, minutes: learn });
      items.push({ key: `q-${c.id}`, kind: "questions", title: c.title, category: c.id, count: q, minutes: qm }); room -= Math.min(m, learn + qm);
    }
    ins.run(d, phase, JSON.stringify(items));
  });
  if (left > 1) ins.run(before, "Rest", JSON.stringify([{ key: "cards", kind: "cards", title: "Light card review", minutes: 15 }, { key: "rest", kind: "rest", title: "Pack your ID and food, then rest", minutes: 0 }]));
  ins.run(exam, "Exam day", "[]");
}
export function getPlan(from?: string, to?: string) {
  const today = isoDay(dayStart()), rows = db.query("SELECT * FROM plan WHERE day>=? AND day<=? ORDER BY day").all(from ?? "0", to ?? "9") as any[];
  const done = new Set((db.query("SELECT day||'|'||key k FROM plan_done").all() as any[]).map((r) => r.k)), c = counts();
  const did = Object.fromEntries((db.query("SELECT q.category c, count(*) n FROM attempts a JOIN questions q ON q.id=a.question_id WHERE a.ts>=? GROUP BY 1").all(dayStart()) as any[]).map((r) => [r.c, r.n]));
  const redo = db.query("SELECT 1 FROM quizzes WHERE title='Redo missed questions' AND finished>=?").get(dayStart()), nothing = !redo && !redoQueue().due.length, bank = inBank();
  const auto = (i: Item) => (i.kind === "cards" ? c.reviewed > 0 && !c.due && !c.fresh : i.kind === "questions" || i.kind === "cars" ? (did[i.category!] ?? 0) >= reach(i, bank) : i.kind === "redo" ? !!redo : false);
  return rows.map((r) => ({ day: r.day, phase: r.phase, items: (JSON.parse(r.items) as Item[]).filter((i) => !(i.kind === "redo" && r.day === today && nothing)).map((i) => ({ ...i, ...(i.kind === "questions" && i.count ? { count: reach(i, bank) } : {}), ...(i.kind === "cars" ? { count: undefined } : {}), done: done.has(`${r.day}|${i.key}`) || (r.day === today && auto(i)), auto: r.day === today && auto(i) })) }));
}
export function setDone(day: string, key: string, on: boolean) { on ? db.query("INSERT OR IGNORE INTO plan_done VALUES(?,?)").run(day, key) : db.query("DELETE FROM plan_done WHERE day=? AND key=?").run(day, key); }
export function setDay(day: string, items: { title: string; minutes: number; category?: string; count?: number; kind?: string }[]) {
  if (!/^\d{4}-\d\d-\d\d$/.test(day) || day < isoDay(dayStart())) throw new Error("Choose today or a later day, as YYYY-MM-DD.");
  const cur = db.query("SELECT phase FROM plan WHERE day=?").get(day) as any, KINDS = ["cards", "learn", "questions", "cars", "redo", "exam", "review", "rest"];
  const list = items.slice(0, 12).map((i, n) => ({ key: i.kind === "cards" || i.kind === "cars" || i.kind === "redo" ? i.kind : `c${n}-${i.category ?? ""}`, kind: KINDS.includes(i.kind ?? "") ? i.kind : "custom", title: String(i.title).slice(0, 120), minutes: Math.max(0, Math.min(600, Math.round(+i.minutes || 0))), ...(CATEGORIES.some((c) => c.id === i.category) ? { category: i.category } : {}), ...(i.count ? { count: Math.min(60, i.count) } : {}) }));
  db.query("INSERT OR REPLACE INTO plan VALUES(?,?,?)").run(day, cur?.phase ?? "Practice", JSON.stringify(list));
}
