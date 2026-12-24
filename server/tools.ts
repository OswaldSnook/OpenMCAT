// Study tools shared by both AIs, served over MCP
import { db, dayStart, getMeta, isoDay, uid } from "./db.ts";
import { CATEGORIES } from "../content/outline.ts";
import { aiMayRead, getSection, searchLibrary } from "./library.ts";
import { addCards, counts } from "./cards.ts";
import { addQuestions, bySkill, createQuiz, mastery, pickQuestions, redoQueue, weakTopics } from "./practice.ts";
import { REASONS, STATUSES, listMistakes, logMistake, matchCategory, updateMistake } from "./mistakes.ts";
import { saveNote, searchNotes } from "./notes.ts";
import { STRUCTURES, checkSpec } from "./visual-specs.ts";
import { find } from "./molecules.ts";
import { daysLeft, getPlan, setDay } from "./plan.ts";
import { addInteractive, renderManim, waitFor } from "./visuals.ts";
import { emit } from "./bus.ts";

type Tool = { name: string; description: string; inputSchema: any; run: (a: any, chat: string | null) => any };
const S = (d: string, x: any = {}) => ({ type: "string", description: d, ...x }), N = (d: string) => ({ type: "integer", description: d });
const obj = (properties: any, required: string[] = []) => ({ type: "object", properties, required, additionalProperties: false });
const CAT = S("AAMC content category code", { enum: CATEGORIES.map((c) => c.id) });

export const MODELS: Record<string, string> = {
  enzyme_kinetics: "Michaelis-Menten and Lineweaver-Burk curves with inhibitors. params: vmax (20 to 200 µM/s, default 100), km (0.5 to 10 mM, default 2), inhibitor (none|competitive|uncompetitive|noncompetitive), inhibitor_ratio ([I]/Ki, 0 to 5, default 2), view (rate|lineweaver)",
  titration: "Weak or strong acid titrated with strong base. params: pka (2 to 10, default 4.76), conc (0.01 to 1 M, default 0.1), strong (boolean)",
  oxygen_dissociation: "Hemoglobin saturation with Bohr shifts. A dashed normal curve stays for comparison. params: ph (7 to 7.8, normal 7.4), pco2 (20 to 80 mmHg, normal 40), temp (32 to 42 °C, normal 37), bpg (1 to 10 mM, normal 5)",
  action_potential: "Membrane potential with Na/K channel phases, scrubbed by time. No params",
  nernst: "Nernst equilibrium potential for an ion. params: z (1|2|-1), out_mM and in_mM (0.1 to 200; default K+ 4 out, 140 in), temp (°C, default 37)",
  lens: "Ray diagram for a thin lens or curved mirror. params: type (converging|diverging|concave|convex), f (4 to 20 cm, positive), do (object distance, 2 to 45 cm)",
  energy_diagram: "Reaction coordinate diagram with catalyst toggle. params: ea (20 to 120 kJ/mol), dg (-80 to 60 kJ/mol), steps (1|2), catalyst (boolean)",
  poiseuille: "Flow in a vessel as radius, length, viscosity and pressure change. All are multiples of normal, default 1. params: radius (0.25 to 2), length, viscosity, dp (each 0.5 to 2)",
  half_life: "Radioactive decay of a sample. params: half_life (1 to 20 h), t (0 to 40 h), n0 (starting amount, default 100)",
  hardy_weinberg: "Genotype frequencies against allele frequency. params: q (0 to 1, default 0.3)",
  projectile: "Projectile path with velocity components. params: speed (5 to 40 m/s), angle (0 to 90 degrees), height (0 to 50 m)",
  peptide_charge: "Net charge of a peptide against pH, with its isoelectric point. params: sequence (one-letter codes, up to 20), ph (0 to 14)",
  circuit: "Resistors in series or parallel with currents and power. params: layout (series|parallel), v (1 to 24 V), r1 r2 r3 (1 to 30 Ω)",
  galvanic_cell: "Two half-cells with electron flow, cell potential, ΔG and the Nernst equation. params: anode and cathode (Zn|Fe|Ni|Pb|Cu|Ag), ratio_exp (log10 Q, -4 to 4)",
  standing_wave: "Harmonics on a string or in a pipe. params: type (string|open|closed), n (harmonic, 1 to 6), length (0.2 to 2 m), speed (m/s, 340 for air)",
  doppler: "Moving source and observer with wavefronts. params: source_speed and observer_speed (-100 to 100 m/s, positive is toward), f (100 to 1000 Hz)",
  gas_particles: "Particles in a box for PV = nRT. params: t (100 to 600 K), v (5 to 40 L), n (0.2 to 2 mol)",
  buoyancy: "A block floating or sinking. params: object_density and fluid_density (200 to 2000 kg/m³)",
  heating_curve: "Temperature against heat for water with phase changes. params: mass (10 to 200 g), q (0 to 1, how far along)",
  pressure_volume_loop: "Left ventricle loop with preload, afterload and contractility. params: preload, afterload, contractility (each 0.6 to 1.5, normal 1)",
  gel: "SDS-PAGE or native gel with protein bands. params: percent (6 to 15 % acrylamide), reducing (boolean)",
  punnett: "Punnett square. params: parent1 and parent2 (e.g. Aa, or AaBb), linked (boolean; sex linked uses XAXa and XAY)",
  signal_detection: "Noise and signal curves with hits, misses and false alarms. params: dprime (0 to 4), criterion (-2 to 4)",
  distribution: "Normal curve with the share between two z scores. params: mean, sd, low, high (values on the same scale)",
  reinforcement: "Cumulative responses under the four schedules. params: schedule (all|FR|VR|FI|VI)",
  demographic_transition: "Birth rate, death rate and population by stage. params: stage (1 to 5)",
  plot: "Any function with sliders. params: title, x_label, y_label, x_min, x_max, y_min, y_max, curves: [{label, expr}], sliders: [{name, label, min, max, value}]. expr uses x, slider names, + - * / ^ and sin cos tan exp ln log10 sqrt abs min max",
};

const FIGURE = obj({ kind: S("Chart type", { enum: ["bar", "line", "scatter"] }), x_label: S("x axis with units"), y_label: S("y axis with units"), series: { type: "array", minItems: 1, maxItems: 5, items: obj({ label: S("Series name"), points: { type: "array", items: obj({ x: S("Group name for bars; a number as text for line and scatter"), y: { type: "number" }, error: { type: "number", description: "Half-length of the error bar" }, mark: S("Short mark above the point, e.g. *") }, ["x", "y"]) } }, ["label", "points"]) }, caption: S("What was measured and how. Leave the conclusion for the student to find"), error_bars: S("What the error bars show, e.g. 'standard error' or '95% confidence intervals'. Needed when any point has an error"), n: S("Sample size and what one sample is, e.g. '24 people per group'"), mark_means: S("What the marks mean and the comparison they refer to, e.g. '* p < 0.05 against vehicle'. Needed when any point has a mark"), source: S("Where the numbers come from. Write 'Invented for practice' if you made them up") }, ["kind", "x_label", "y_label", "series", "source"]);
const show = (model: string) => (a: any, chat: string | null) => { const { title, ...p } = a; return { visual_id: addInteractive(title, model, checkSpec(model, p), chat), shown_to_student: true }; };

export const TOOLS: Tool[] = [
  { name: "search_library", description: "Search the preloaded MCAT library (Wikipedia articles and OpenStax textbook sections). Use before explaining a topic you should ground in a source. Results marked reader_only give a title to recommend but their text is not available to you.",
    inputSchema: obj({ query: S("Key terms"), category: CAT }, ["query"]),
    run: (a) => {
      const f = (source: string) => searchLibrary(a.query, { category: a.category, source, limit: 5 }).map((h) => ({ id: h.id, title: h.title, book: h.book, category: h.category, link: `/library/${h.id}`, ...(aiMayRead(h.source) ? { snippet: h.snippet } : { reader_only: true }) }));
      return { results: [...f("wikipedia"), ...f("openstax")], how_to_cite: "Link with markdown, e.g. [Enzyme kinetics](/library/123)" };
    } },
  { name: "read_section", description: "Read a library section by id.", inputSchema: obj({ id: N("Section id from search_library") }, ["id"]),
    run: (a) => { const s = getSection(a.id); if (!s) throw new Error("No such section"); if (!aiMayRead(s.source)) return { title: s.title, book: s.book, link: `/library/${s.id}`, reader_only: true, note: "The publisher does not allow this text in AI tools by default. Explain from your own knowledge and point the student to the link." }; return { title: s.title, source: s.book, url: s.url, text: s.body.slice(0, 16000) }; } },
  { name: "search_notes", description: "Search the student's own notes, including transcribed handwriting.", inputSchema: obj({ query: S("Key terms; empty for the most recent notes") }, ["query"]), run: (a) => searchNotes(a.query, 6).map((n: any) => ({ id: n.id, title: n.title, category: n.category, link: `/notes/${n.id}`, text: n.body.slice(0, 3000) })) },
  { name: "save_note", description: "Save a study note for the student in Markdown. Use when they ask to keep something.", inputSchema: obj({ title: S("Title"), body: S("Markdown with $LaTeX$"), category: CAT }, ["title", "body"]), run: (a) => { const n = saveNote(a); return { id: n.id, link: `/notes/${n.id}` }; } },
  { name: "create_flashcards", description: "Add flashcards. One fact per card, short answers. Front and back are Markdown with $LaTeX$. For cloze cards put {{c1::answer}} in front. They are scheduled with spaced repetition and export to Anki.",
    inputSchema: obj({ deck: S("Deck name, e.g. 'Biochem::Enzymes'"), cards: { type: "array", maxItems: 40, items: obj({ front: S("Question or cloze text"), back: S("Answer, or extra detail for cloze"), category: CAT }, ["front", "back"]) } }, ["deck", "cards"]),
    run: (a, chat) => { const ids = addCards(a.deck, a.cards, "AI tutor"); return { deck: a.deck, added: ids.length, skipped_duplicates: a.cards.length - ids.length, card_ids: ids }; } },
  { name: "create_quiz", description: "Show an interactive multiple-choice quiz in the chat. Write new MCAT-style questions, or omit questions and set bank_count to draw from the built-in question bank. Do not reveal the answers in your message. Wrong answers are added to the mistake log automatically.",
    inputSchema: obj({ title: S("Quiz title"), questions: { type: "array", maxItems: 20, items: obj({ category: CAT, stem: S("Question in Markdown with $LaTeX$"), choices: { type: "array", items: { type: "string" }, minItems: 4, maxItems: 4 }, answer: N("0-based index of the correct choice. Vary the position."), skill: { type: "integer", minimum: 1, maximum: 4, description: "Science: 1 concepts, 2 problem solving, 3 research design, 4 data and statistics. CARS: 1 comprehension, 2 within the text, 3 beyond the text" }, explanation: S("Why the answer is right and why each tempting choice is wrong") }, ["category", "stem", "choices", "answer", "explanation"]) }, passage: obj({ title: S("Passage title"), body: S("Passage text for passage-based questions"), credit: S("Where it is from; say 'Written by AI' if you wrote it"), figure: FIGURE }, ["title", "body", "credit"]), bank_count: N("How many bank questions to draw"), bank_category: CAT }, ["title"]),
    run: (a, chat) => db.transaction(() => { // all or nothing, so a quiz with a mistake in it leaves no loose questions behind
      let ids: number[];
      if (a.questions?.length) {
        const pid = a.passage ? uid() : null;
        if (pid) db.query("INSERT INTO passages(id,title,body,credit,figure) VALUES(?,?,?,?,?)").run(pid, a.passage.title, a.passage.body, a.passage.credit, a.passage.figure ? JSON.stringify(checkSpec("figure", a.passage.figure)) : null);
        ids = addQuestions(a.questions.map((q: any) => ({ ...q, passage_id: pid })), "AI tutor");
      } else ids = pickQuestions({ category: a.bank_category, count: Math.min(a.bank_count || 5, 30), weak: !a.bank_category });
      if (!ids.length) throw new Error("No questions matched.");
      return { quiz_id: createQuiz(a.title, ids, chat), questions: ids.length, shown_to_student: true };
    })() },
  { name: "get_progress", description: "The student's exam date, accuracy by topic, weakest topics, cards due and recent quiz results. Call before giving study advice or planning.", inputSchema: obj({}),
    run: () => ({ exam_date: getMeta("exam_date"), days_left: daysLeft(), hours_per_day: getMeta("hours_per_day"), plan_today: getPlan(isoDay(dayStart()), isoDay(dayStart()))[0] ?? null, missed_questions_due: redoQueue().due.length, practice_exam_scores: db.query("SELECT date,name,cp,cars,bb,ps,cp+cars+bb+ps total FROM scores ORDER BY date").all(), accuracy_by_skill: bySkill().map((x) => `${x.name}: ${x.ok}/${x.n}`), self_rated: mastery().filter((m) => m.confidence).map((m) => `${m.id}: ${["low", "medium", "high"][m.confidence - 1]} confidence`), target_score: getMeta("target_score"), today: isoDay(), cards: counts(), weakest: weakTopics(6).map((w) => ({ category: w.id, title: w.title, answered: w.answered, correct: w.correct, open_mistakes: w.openMistakes })), by_topic: mastery().filter((m) => m.answered).map((m) => `${m.id} ${m.title}: ${m.correct}/${m.answered}`), questions_last_7_days: (db.query("SELECT count(*) n FROM attempts WHERE ts>?").get(dayStart() - 6 * 864e5) as any).n }) },
  { name: "list_mistakes", description: "Read the student's log of questions they got wrong.", inputSchema: obj({ category: CAT, status: S("Filter", { enum: STATUSES }), limit: N("Default 20") }), run: (a) => listMistakes().filter((m) => (!a.category || m.category === a.category) && (!a.status || m.status === a.status)).slice(0, a.limit || 20).map(({ updated, question_id, ...m }) => m) },
  { name: "log_mistake", description: "Add a wrong question to the mistake log, for example one the student describes or photographs from a practice test.", inputSchema: obj({ category: CAT, source: S("Where the question came from"), question: S("The question, short"), my_answer: S("What they chose"), correct_answer: S("Right answer"), reason: S("Type of error", { enum: REASONS }), why: S("Why they missed it"), fix: S("What to do next time") }, ["category", "question"]), run: (a) => ({ id: logMistake(a).id, saved: true }) },
  { name: "update_mistake", description: "Update a mistake log entry, for example to record why it happened or mark it fixed.", inputSchema: obj({ id: S("Mistake id"), reason: S("Type of error", { enum: REASONS }), why: S("Why they missed it"), fix: S("What to do next time"), status: S("Status", { enum: STATUSES }) }, ["id"]), run: ({ id, ...m }) => { if (!updateMistake(id, m)) throw new Error("No such mistake"); return { saved: true }; } },
  { name: "show_interactive", description: `Show an interactive model with sliders in the chat. Instant. Prefer this whenever changing a value teaches the idea. Models:\n${Object.entries(MODELS).map(([k, v]) => `- ${k}: ${v}`).join("\n")}`,
    inputSchema: obj({ title: S("Short title"), model: S("Model", { enum: Object.keys(MODELS) }), params: { type: "object", description: "Starting values in the units listed. Leave out any you want at normal", additionalProperties: true } }, ["title", "model"]),
    run: (a, chat) => ({ visual_id: addInteractive(a.title, a.model, a.params, chat), shown_to_student: true }) },
  { name: "draw_diagram", description: "Draw a pathway, process, feedback loop, concept map or cycle. The student can hide the labels and test themselves. Use for anything with steps or causes. Never draw diagrams with text characters.",
    inputSchema: obj({ title: S("Short title"), layout: S("flow for pathways and maps, cycle for closed loops such as the citric acid cycle", { enum: ["flow", "cycle"] }), direction: S("Flow direction. Use down for more than 5 steps in a row", { enum: ["right", "down"] }), nodes: { type: "array", minItems: 2, maxItems: 24, items: obj({ id: S("Short id"), label: S("At most about 5 words"), note: S("One short extra line, e.g. an enzyme or a location"), tone: S("key for the step to remember", { enum: ["plain", "key", "input", "output"] }) }, ["id", "label"]) }, edges: { type: "array", maxItems: 40, items: obj({ from: S("Node id"), to: S("Node id"), label: S("Short label, e.g. an enzyme"), kind: S("inhibits draws a blunt end", { enum: ["leads_to", "activates", "inhibits"] }) }, ["from", "to"]) } }, ["title", "layout", "nodes", "edges"]), run: show("diagram") },
  { name: "draw_figure", description: "Draw a data figure like the ones in MCAT passages: bars, lines or scatter with error bars. Use to practice reading data. Each series gets its own color, shape and pattern, so refer to series by name and never by color.", inputSchema: { ...FIGURE, properties: { title: S("Short title"), ...FIGURE.properties }, required: ["title", ...FIGURE.required] }, run: show("figure") },
  { name: "work_steps", description: "Show a worked problem whose steps the student reveals one at a time. Use for calculations and multi-step reasoning.", inputSchema: obj({ title: S("Short title"), problem: S("The problem, Markdown with $LaTeX$"), steps: { type: "array", minItems: 2, maxItems: 12, items: obj({ title: S("What this step does"), body: S("The working, Markdown with $LaTeX$") }, ["title", "body"]) }, answer: S("Final answer with units") }, ["title", "problem", "steps", "answer"]), run: show("steps") },
  { name: "compare", description: "Show a comparison table with cells the student can cover and recall. Use for things that get confused, e.g. mitosis and meiosis.", inputSchema: obj({ title: S("Short title"), columns: { type: "array", minItems: 2, maxItems: 5, items: { type: "string" } }, rows: { type: "array", minItems: 1, maxItems: 14, items: obj({ label: S("Feature"), cells: { type: "array", items: { type: "string" }, description: "One per column, short" } }, ["label", "cells"]) } }, ["title", "columns", "rows"]), run: show("compare") },
  { name: "show_structure", description: `Show the real 3D structure of any molecule or protein, which the student can turn. Never say one is unavailable or build one by hand before trying this. Small molecules and drugs: give the common or generic name, or smiles when the exact stereochemistry matters. Proteins and other large ones: give the name, plus pdb_id if you know a good entry. If the name fits several, you get a list to choose from: call again with that pdb_id. The result says what was shown, so check it is the right one. These open without internet: ${Object.entries(STRUCTURES).map(([k, v]) => `${k}: ${v}`).join(". ")}.`,
    inputSchema: obj({ title: S("Short title"), structure: S("Name, e.g. methamphetamine, cholesterol, ATP synthase, hemoglobin"), kind: S("What it is", { enum: ["molecule", "protein"] }), pdb_id: S("Protein Data Bank ID, e.g. 4M48"), smiles: S("SMILES of a small molecule"), color: S("How to color a protein", { enum: ["chain", "secondary", "rainbow"] }), focus: S("What to look for, one sentence") }, ["title", "structure"]),
    run: async (a, chat) => {
      const { title, structure, kind, pdb_id, smiles, color, focus } = a, view = { ...(color && { color }), ...(focus && { focus }) };
      if (STRUCTURES[structure] && !pdb_id && !smiles) return show("structure")({ title, structure, ...view }, chat);
      const r = await find({ name: structure, kind, pdb_id, smiles }); if ("choices" in r) return { shown_to_student: false, choose_one: r.choices.map((c) => ({ pdb_id: c.ref.slice(4), title: c.name, about: c.detail })), next: "Call show_structure again with the pdb_id that fits best." };
      const s = r.shape; return { ...(show("structure")({ title, ref: s.ref, ...view }, chat) as any), showing: s.name, ...(s.formula && { formula: s.formula }), ...(s.source && { source: s.source }), about: s.detail || undefined };
    } },
  { name: "change_plan_day", description: "Replace one day of the student's study plan. Ask before changing more than one day.", inputSchema: obj({ day: S("YYYY-MM-DD"), items: { type: "array", maxItems: 10, items: obj({ kind: S("Type", { enum: ["cards", "learn", "questions", "cars", "redo", "exam", "review", "rest", "custom"] }), title: S("Task"), minutes: N("Minutes"), category: CAT, count: N("Number of questions") }, ["kind", "title", "minutes"]) } }, ["day", "items"]), run: (a) => { setDay(a.day, a.items); emit({ type: "plan" }); return { saved: true }; } },
  { name: "animate", description: `Render a 3Blue1Brown-style Manim animation and show it in the chat. Use for processes and derivations that unfold step by step. Takes 10 to 60 seconds and returns an error to fix if the code fails.
Write one class extending StudyScene. Start with "from omc import *" (this includes manim). Rules:
- Frame is 14.2 wide by 8 high. Keep everything within x ±6.5 and y ±3.6. Use VGroup(...).arrange() and next_to() so labels never overlap; FadeOut old items before adding new ones.
- No LaTeX is installed. Never use Tex or MathTex. For maths use MathTypst with Typst syntax, e.g. MathTypst("v = (V_max [S]) / (K_m + [S])"); quote multi-letter words: MathTypst('Delta G = Delta H - T Delta S'). Use Text(..., font_size=28) for words.
- Helpers: self.title("..."), self.caption("...") replaces the bottom caption, self.clear_all(). Colours: BLUE_, GOLD_, TEAL_, ROSE_, INK, DIM.
- 20 to 60 seconds long, or the length the student asks for. Add up every run_time (default 1 s per play) and wait (default 1 s) before you send it.
- Do not put a length in the title. Imports allowed: omc, manim, numpy, math.`,
    inputSchema: obj({ title: S("Short title"), code: S("Python source") }, ["title", "code"]),
    run: async (a, chat) => { const id = renderManim(a.title, a.code, chat); if (chat) emit({ type: "chat-visual", chat, id }); const v = await waitFor(id); if (v.status === "failed") throw new Error(`Render failed: ${v.error}`); return { visual_id: id, shown_to_student: true, seconds: v.spec.seconds, note: "This is the real length. If the student set a limit and this is well over it, tell them the real length and offer a shorter cut." }; } },
];

// Checks what the AI sent against the tool's own definition, so a slip gets it a clear error and never reaches the student's data or screen.
// Optional parts that do not fit are left out. Numbers sent as text, and topics sent by name, are understood.
export function fit(s: any, v: any, at = ""): any {
  const no = (m: string): never => { throw new Error(at ? `"${at}" ${m}` : m); }, within = (k: string | number) => (at ? `${at}.${k}` : String(k));
  if (typeof v === "string" && (s.type === "array" || s.type === "object")) try { v = JSON.parse(v); } catch {}
  if (s.type === "string") {
    if (typeof v === "number" || typeof v === "boolean") v = String(v);
    if (typeof v !== "string") no("must be text."); if (v.length > 60000) no("is too long.");
    if (!s.enum || s.enum.includes(v)) return v;
    const near = s.enum.find((x: string) => x.toLowerCase() === v.trim().toLowerCase()) ?? (s === CAT ? matchCategory(v) : null);
    return near ?? no(`must be one of: ${s.enum.join(", ")}.`);
  }
  if (s.type === "integer" || s.type === "number") {
    const n = typeof v === "string" && v.trim() ? Number(v) : v; if (typeof n !== "number" || !isFinite(n) || (s.type === "integer" && !Number.isSafeInteger(n))) no(`must be a ${s.type === "integer" ? "whole " : ""}number.`);
    if (n < (s.minimum ?? -Infinity) || n > (s.maximum ?? Infinity)) no(`must be from ${s.minimum} to ${s.maximum}.`); return n;
  }
  if (s.type === "boolean") return typeof v === "boolean" ? v : v === "true" ? true : v === "false" ? false : no("must be true or false.");
  if (s.type === "array") { if (!Array.isArray(v)) no("must be a list."); if (v.length > (s.maxItems ?? 500)) no(`can have at most ${s.maxItems ?? 500} entries.`); return v.map((x: any, i: number) => fit(s.items, x, within(i))); }
  if (!v || typeof v !== "object" || Array.isArray(v)) no("must be an object."); if (!s.properties) return v;
  const o: any = {};
  for (const [k, p] of Object.entries<any>(s.properties)) {
    const must = s.required?.includes(k); if (v[k] == null) { if (must) throw new Error(`Missing "${within(k)}"`); continue; }
    try { o[k] = fit(p, v[k], within(k)); } catch (e) { if (must || p.type === "array" || p.type === "object") throw e; }
  }
  return o;
}

export async function handleMcp(req: any, chat: string | null, live = true): Promise<any | null> {
  const ok = (result: any) => ({ jsonrpc: "2.0", id: req.id, result });
  switch (req.method) {
    case "initialize": return ok({ protocolVersion: req.params?.protocolVersion ?? "2025-06-18", capabilities: { tools: {} }, serverInfo: { name: "openmcat", version: "0.1.0" } });
    case "ping": return ok({});
    case "tools/list": return ok({ tools: TOOLS.map(({ run, ...t }) => t) });
    case "tools/call": {
      const t = TOOLS.find((x) => x.name === req.params?.name);
      if (!live) return ok({ content: [{ type: "text", text: "This chat is not running." }], isError: true });
      if (!t) return ok({ content: [{ type: "text", text: "Unknown tool" }], isError: true });
      try {
        const args = req.params.arguments ?? {}, r = await t.run(fit(t.inputSchema, args), chat);
        if (chat) emit({ type: "tool-result", chat, tool: t.name, result: r, args });
        return ok({ content: [{ type: "text", text: JSON.stringify(r) }] });
      } catch (e: any) { return ok({ content: [{ type: "text", text: String(e.message ?? e) }], isError: true }); }
    }
    default: return req.id == null ? null : { jsonrpc: "2.0", id: req.id, error: { code: -32601, message: "Method not found" } };
  }
}
