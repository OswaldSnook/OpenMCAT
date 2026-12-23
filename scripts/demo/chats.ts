// The demo's tutor sessions. Written by hand; no AI wrote or saw them.
import { clock } from "./clock.ts";
import { db, uid } from "../../server/db.ts";
import { addCards } from "../../server/cards.ts";
import { addQuestions, answer, createQuiz, weakTopics, type NewQ } from "../../server/practice.ts";
import { addInteractive } from "../../server/visuals.ts";
import { checkSpec } from "../../server/visual-specs.ts";
import { MODELS } from "../../server/tools.ts";

type Part = Record<string, any>; type C = { id: string };
const sec = (t: string) => db.query("SELECT id,title,book FROM sections WHERE source='wikipedia' AND title=?").get(t) as any;
const L = (t: string) => { const s = sec(t); if (!s) throw new Error(`No library page "${t}"`); return `[${s.title}](/library/${s.id})`; };
const say = (text: string): Part => ({ type: "text", text });
const tool = (name: string, input: any, result: any): Part => ({ type: "tool", id: uid(), name, status: "done", input, result });
const look = (query: string, ...titles: string[]) => tool("search_library", { query }, { results: titles.map(sec).map((s) => ({ id: s.id, title: s.title, book: s.book, link: `/library/${s.id}` })) });
const draw = (c: C, title: string, name: string, model: string, params: any) => { if (name === "show_interactive") { if (!MODELS[model]) throw new Error(model); } else checkSpec(model, params); return tool(name, { title }, { visual_id: addInteractive(title, model, params, c.id) }); };
const show = (c: C, title: string, model: string, params = {}) => draw(c, title, "show_interactive", model, params);
const film = (c: C, title: string, scene: string) => { const id = uid(); db.query("INSERT INTO visuals VALUES(?,?,'manim','{}','ready',?,NULL,?,?)").run(id, title, `/videos/builtin-${scene}.mp4`, c.id, clock.t); return tool("animate", { title }, { visual_id: id }); };
const deck = (name: string, category: string, cards: [string, string][]) => { const ids = addCards(name, cards.map(([front, back]) => ({ front, back, category })), "AI tutor"); return tool("create_flashcards", { deck: name, count: cards.length }, { deck: name, added: ids.length, card_ids: ids }); };
// picks: the choices the student made, in order; leave some out for an unfinished quiz
const quiz = (c: C, title: string, qs: NewQ[], picks: number[]) => { const ids = addQuestions(qs, "AI tutor"), z = createQuiz(title, ids, c.id); picks.forEach((p, i) => { clock.t += 70e3 + i * 9e3; answer(z, ids[i], p, 52e3 + i * 11e3, false); }); return tool("create_quiz", { title, questions: qs.length }, { quiz_id: z }); };

type Turn = string | ((c: C) => Part[]);
export type Chat = { ago: number; hour: number; title: string; cat?: string; mode: string; pinned?: boolean; turns: Turn[] };
export function write(x: Chat) {
  const c = { id: uid() }, start = clock.t;
  db.query("INSERT INTO chats(id,title,provider,model,mode,created,updated,category,pinned) VALUES(?,?,'chatgpt','gpt-6-astra',?,?,?,?,?)").run(c.id, x.title, x.mode, start, start, x.cat ?? null, x.pinned ? 1 : 0);
  x.turns.forEach((t, i) => {
    const user = typeof t === "string", at = clock.t, ms = 6000 + ((i * 7919 + x.title.length * 911) % 19000), parts = user ? [say(t)] : t(c);
    db.query("INSERT INTO messages(id,chat_id,role,parts,created,meta) VALUES(?,?,?,?,?,?)").run(uid(), c.id, user ? "user" : "assistant", JSON.stringify(parts), at, user ? null : JSON.stringify({ provider: "chatgpt", model: "gpt-6-astra", effort: "medium", mode: x.mode, ms }));
    clock.t += user ? ms : 110e3;
  });
  db.query("UPDATE chats SET updated=? WHERE id=?").run(clock.t, c.id);
}

export const CHATS: Chat[] = [
  { ago: 43, hour: 18, title: "Where do I start?", mode: "plan", turns: [
    "I test in about 11 weeks and I have not touched physics since freshman year. Where do I start?",
    (c) => [tool("get_progress", {}, {}), say("Start with a cold practice exam this week, even though it will feel bad. It tells us where your hours should go. Then split the time like this:"),
      draw(c, "Your 11 weeks", "compare", "compare", { columns: ["Learn", "Practice", "Final review"], rows: [{ label: "Weeks", cells: ["1 to 5", "6 to 9", "10 to 11"] }, { label: "Most days", cells: ["One or two topics, then questions on them", "Mixed timed blocks", "Weak topics and light cards"] }, { label: "Every day", cells: ["Cards and one CARS passage", "Cards, CARS, redo misses", "Cards, CARS, redo misses"] }, { label: "Full exams", cells: ["One baseline", "One a week", "Last one a week before"] }] }),
      say("Your plan already follows this. Since physics is rusty, do a little of it often instead of one big weekend. Which feels worse right now: circuits, or light and sound?")],
    "Light and sound. I never know when the sign is negative.",
    () => [say("Then we will start there next week. Rate that topic **low** under Progress so the plan gives it more time.")]] },
  { ago: 36, hour: 19, title: "Lens and mirror signs", cat: "4D", mode: "socratic", turns: [
    "Every lens question I get wrong is because of a sign. Can you help me see it instead of memorizing?",
    (c) => [look("thin lens equation sign convention", "Thin lens"), say("Let's build it. Drag the object toward this converging lens and stop when something strange happens to the image."), show(c, "Converging lens", "lens", { type: "converging", f: 10, do: 25 }), say("What changes when the object passes the focal point?")],
    "It flips to the same side as the object and gets big and upright",
    (c) => [say(`Exactly. Same side as the object means the light only *seems* to come from there, so the image is **virtual** and $d_i$ is **negative**. You just derived the sign rule. The background is in ${L("Thin lens")}.\n\nNow use it on numbers.`),
      draw(c, "Magnifying glass", "work_steps", "steps", { problem: "An object sits $5\\text{ cm}$ from a converging lens with $f = 10\\text{ cm}$. Where is the image, and how large is it?", steps: [{ title: "Predict first", body: "The object is inside the focal point, so expect a virtual, upright, larger image." }, { title: "Use the lens equation", body: "$\\frac{1}{d_i} = \\frac{1}{f} - \\frac{1}{d_o} = \\frac{1}{10} - \\frac{1}{5} = -\\frac{1}{10}$" }, { title: "Read the sign", body: "$d_i = -10\\text{ cm}$. Negative means virtual, on the object's side." }, { title: "Find the size", body: "$m = -\\frac{d_i}{d_o} = -\\frac{-10}{5} = +2$. Positive means upright." }], answer: "$10\\text{ cm}$ from the lens on the object's side, upright, twice as tall" })],
    "ok that finally makes sense. so diverging lenses are always negative?",
    () => [say("Yes, for a real object. A **diverging** lens always gives a virtual, upright, smaller image, so $d_i$ is always negative. The same goes for a **convex** mirror.")]] },
  { ago: 31, hour: 17, title: "Why the oxygen curve is S shaped", cat: "1A", mode: "tutor", turns: [
    "Why is hemoglobin's curve S shaped but myoglobin's isn't?",
    (c) => [look("hemoglobin cooperativity", "Hemoglobin", "Oxygen–hemoglobin dissociation curve"), say("Because hemoglobin has **four subunits that talk to each other**. When one binds oxygen, the others shift from the tight T state toward the relaxed R state and bind the next oxygen more easily. Myoglobin has one subunit, so there is nothing to cooperate with."),
      draw(c, "Hemoglobin", "show_structure", "structure", { structure: "hemoglobin", focus: "Find the four hemes, one in each subunit." }), show(c, "Oxygen dissociation in exercise", "oxygen_dissociation", { ph: 7.2, pco2: 55, temp: 39, bpg: 5 }),
      say(`The solid curve is a working muscle: more acid, more CO₂, more heat. It shifts **right**, so hemoglobin lets go of oxygen where it is needed. See ${L("Oxygen–hemoglobin dissociation curve")}.`)],
    "make me cards for this",
    () => [deck("Biochem misses", "1A", [["Which way does the hemoglobin curve shift when pH falls?", "Right. $H^+$ favors the T state, so $O_2$ is released (Bohr effect)."], ["Why is myoglobin's oxygen curve a hyperbola?", "It has one subunit, so binding is not cooperative."], ["What does 2,3-BPG do to oxygen affinity?", "Lowers it by stabilizing the T state."], ["Fetal hemoglobin curve compared with adult?", "Shifted left: higher affinity, because it binds 2,3-BPG weakly."]]), say("Four cards added. The one about fetal hemoglobin is the exam's favorite twist.")]] },
  { ago: 26, hour: 20, title: "Action potential, start to finish", cat: "3A", mode: "tutor", turns: [
    "Can you animate an action potential? I keep mixing up which channel does what.",
    (c) => [film(c, "Action potential", "action_potential"), say("Two channels do nearly everything. **Na⁺ channels** open fast and drive the voltage up, then inactivate. **K⁺ channels** open slowly and bring it back down, overshooting a little. Scrub through it yourself:"), show(c, "Membrane potential", "action_potential")],
    "quiz me",
    (c) => [quiz(c, "Action potential check", [
      { category: "3A", stem: "A toxin stops voltage-gated Na⁺ channels from inactivating. What happens to the action potential?", choices: ["It lasts longer", "It never reaches threshold", "It becomes a graded potential", "The resting potential becomes more negative"], answer: 0, explanation: "Without inactivation, Na⁺ keeps entering, so repolarization is delayed." },
      { category: "3A", stem: "What causes the relative refractory period?", choices: ["Every Na⁺ channel is inactivated", "K⁺ channels are still open, so the membrane is hyperpolarized", "The Na⁺/K⁺ pump has stopped", "Ca²⁺ has blocked the axon"], answer: 1, explanation: "A stronger stimulus than usual is needed because K⁺ is still leaving the cell." },
      { category: "3A", stem: "Why does myelin speed up conduction?", choices: ["It adds Na⁺ channels along the whole axon", "It lowers membrane resistance", "Less charge leaks out, so the signal jumps between nodes", "It raises membrane capacitance"], answer: 2, explanation: "Myelin raises resistance and lowers capacitance. The action potential is renewed only at the nodes of Ranvier." }], [0, 0, 2]),
      say("Two of three. The one you missed is the difference between the refractory periods: **absolute** means Na⁺ channels are inactivated, **relative** means K⁺ channels are still open.")]] },
  { ago: 21, hour: 16, title: "SN1 or SN2?", cat: "5D", mode: "tutor", turns: [
    "How do I decide between SN1 and SN2 quickly on test day?",
    (c) => [look("SN1 SN2 mechanism", "SN1 reaction", "SN2 reaction"), say("Look at the **carbon with the leaving group** first. That alone settles most questions."),
      draw(c, "SN1 and SN2", "compare", "compare", { columns: ["SN1", "SN2"], rows: [{ label: "Best carbon", cells: ["Tertiary", "Methyl or primary"] }, { label: "Steps", cells: ["Two, through a carbocation", "One, all at once"] }, { label: "Rate depends on", cells: ["Substrate only", "Substrate and nucleophile"] }, { label: "Stereochemistry", cells: ["Mostly racemic", "Inverted"] }, { label: "Solvent", cells: ["Polar protic", "Polar aprotic"] }, { label: "Nucleophile", cells: ["Weak is fine", "Strong"] }] }), film(c, "SN1 and SN2 mechanisms", "sn1_sn2"), say("Cover the table and fill it in from memory. Get all six rows and you are done with this topic.")],
    "got 5 of 6, missed the solvent",
    () => [deck("Orgo misses", "5D", [["Which solvent favors SN2?", "Polar **aprotic**, such as acetone or DMSO. It leaves the nucleophile free to attack."], ["Which solvent favors SN1?", "Polar **protic**, such as water or ethanol. It stabilizes the carbocation and the leaving group."]]), say("That is the hardest row. The reason to remember: protic solvents surround the nucleophile with hydrogen bonds, which slows it down. I added two cards.")]] },
  { ago: 16, hour: 18, title: "Reinforcement schedules", cat: "7C", mode: "drill", turns: [
    "drill me on reinforcement schedules",
    (c) => [show(c, "Four schedules", "reinforcement", { schedule: "all" }), quiz(c, "Schedules drill", [
      { category: "7C", stem: "A slot machine pays out after an unpredictable number of plays. Which schedule is this?", choices: ["Fixed ratio", "Variable ratio", "Fixed interval", "Variable interval"], answer: 1, explanation: "Unpredictable number of responses means variable ratio. It gives high, steady responding that resists extinction." },
      { category: "7C", stem: "Students study little after an exam and cram before the next scheduled one. Which schedule gives this pattern?", choices: ["Fixed interval", "Variable interval", "Fixed ratio", "Variable ratio"], answer: 0, explanation: "Responding speeds up as the known time approaches, which makes the scalloped curve of a fixed interval." },
      { category: "7C", stem: "A parent stops nagging once the dishes are done, and the child does the dishes more often. This is:", choices: ["Positive reinforcement", "Negative reinforcement", "Positive punishment", "Negative punishment"], answer: 1, explanation: "Something unpleasant is removed and the behavior increases." }], [1, 0, 1]), say(`Three for three. "Negative" means something is **taken away**, not that it is bad. Details in ${L("Operant conditioning")}.`)]] },
  { ago: 12, hour: 17, title: "Buffers without a calculator", cat: "5A", mode: "tutor", turns: [
    "I freeze on buffer questions because there's no calculator. What's the shortcut?",
    (c) => [look("Henderson-Hasselbalch buffer", "Buffer solution"), say("You only need three logs: $\\log 1 = 0$, $\\log 2 \\approx 0.3$ and $\\log 10 = 1$. Everything else you can bracket."),
      draw(c, "Buffer pH by hand", "work_steps", "steps", { problem: "A buffer has $0.20\\text{ M}$ acetate and $0.10\\text{ M}$ acetic acid, $pK_a = 4.76$. What is the pH?", steps: [{ title: "Compare base and acid", body: "There is more base than acid, so the pH must be **above** 4.76. That often removes two choices." }, { title: "Take the ratio", body: "$\\frac{[A^-]}{[HA]} = \\frac{0.20}{0.10} = 2$" }, { title: "Use the log you know", body: "$pH = 4.76 + \\log 2 \\approx 4.76 + 0.30$" }], answer: "$pH \\approx 5.06$" }),
      show(c, "Weak acid titration", "titration", { pka: 4.76, conc: 0.1 }), say("On the curve, the flat part is where pH is close to $pK_a$. That is the buffer region, and halfway to the equivalence point $pH = pK_a$ exactly.")],
    "wait why is the equivalence point above 7",
    () => [say("Because at that point all the acetic acid has become **acetate, which is a weak base**. It takes a proton from water and leaves some $OH^-$ behind.\n\n- Weak acid with strong base: above 7\n- Strong acid with strong base: 7\n- Strong acid with weak base: below 7")]] },
  { ago: 8, hour: 19, title: "CARS: inference questions", cat: "CARS", mode: "teach", turns: [
    "Let me explain how I do inference questions and you tell me what's wrong. I look for the answer that sounds the most like the passage.",
    () => [tool("list_mistakes", { category: "CARS" }, {}), say("That habit explains several of your misses. Choices that reuse the passage's words are often traps, because the writer takes familiar words and changes the claim.\n\nTry this instead:\n\n1. Say the author's point in your own words before reading the choices.\n2. For each choice ask, **\"Would the author have to agree?\"** Not \"could\".\n3. Be suspicious of *always*, *only* and *never*.\n\nNow explain step 2 back to me. What is the difference between could and have to?")],
    "could = not contradicted. have to = if the passage is true then this must be true",
    () => [say("Perfect. That one change is worth more than reading faster. Use it on today's passage and write one sentence after each question on why the wrong choice looked good.")]] },
  { ago: 5, hour: 20, title: "Practice exam 2 review", mode: "plan", pinned: true, turns: [
    "Just finished practice exam 2: 126 / 126 / 129 / 127. What should I change?",
    (c) => { const w = weakTopics(3); return [tool("get_progress", {}, {}), draw(c, "Your practice exams", "draw_figure", "figure", { kind: "line", x_label: "Exam", y_label: "Section score", series: [["Chem/Phys", [123, 124, 125, 126]], ["CARS", [124, 125, 125, 126]], ["Bio/Biochem", [126, 127, 128, 129]], ["Psych/Soc", [125, 126, 127, 127]]].map(([label, v]) => ({ label, points: (v as number[]).map((y, i) => ({ x: i + 1, y })) })), caption: "Four practice exams, baseline first." }),
      say(`**508, up ten points from your baseline.** Bio/Biochem is carrying you. Chem/Phys has the most room.\n\nThe topics that would help most now:\n\n${w.map((t, i) => `${i + 1}. **${t.title}**, ${t.correct} of ${t.answered} correct`).join("\n")}\n\nMy suggestion: swap one Bio block a week for a timed Chem/Phys block, and keep the rest. You are four points from your 512 target with a month left.`)]; },
    "ok do that. I also ran out of time on the last passage",
    () => [say("Then practice the **skip**: any question that takes over 90 seconds gets a guess, a flag, and you move on. Your timed blocks here use the same flag and review screen, so rehearse it there.")]] },
  { ago: 2, hour: 18, title: "Citric acid cycle from memory", cat: "1D", mode: "tutor", turns: [
    "Draw the citric acid cycle so I can test myself",
    (c) => [look("citric acid cycle", "Citric acid cycle"), draw(c, "Citric acid cycle", "draw_diagram", "diagram", { layout: "cycle", nodes: [{ id: "ac", label: "Acetyl-CoA", note: "2 C", tone: "input" }, { id: "cit", label: "Citrate", note: "6 C" }, { id: "iso", label: "Isocitrate", note: "6 C" }, { id: "akg", label: "α-Ketoglutarate", note: "5 C", tone: "key" }, { id: "suc", label: "Succinyl-CoA", note: "4 C" }, { id: "su", label: "Succinate", note: "4 C" }, { id: "fum", label: "Fumarate", note: "4 C" }, { id: "mal", label: "Malate", note: "4 C" }, { id: "oaa", label: "Oxaloacetate", note: "4 C" }], edges: [{ from: "ac", to: "cit" }, { from: "oaa", to: "cit" }, { from: "cit", to: "iso" }, { from: "iso", to: "akg", label: "NADH" }, { from: "akg", to: "suc", label: "NADH" }, { from: "suc", to: "su", label: "GTP" }, { from: "su", to: "fum", label: "FADH₂" }, { from: "fum", to: "mal" }, { from: "mal", to: "oaa", label: "NADH" }] }), say("Press **Hide labels** and go around once. Then tell me: which three steps make NADH?")],
    "isocitrate to a-ketoglutarate, a-ketoglutarate to succinyl-CoA, malate to oxaloacetate",
    () => [say(`All three correct. Each turn gives **3 NADH, 1 FADH₂ and 1 GTP**, and each glucose gives two turns. More in ${L("Citric acid cycle")}.\n\nOne step further: the cell is full of ATP. Which way does isocitrate dehydrogenase go?`)],
    "slower, ATP inhibits it",
    () => [say("Right. High ATP and NADH slow it, high ADP speeds it up. You have this one.")]] },
  { ago: 1, hour: 17, title: "Carriers and Hardy-Weinberg", cat: "1C", mode: "tutor", turns: [
    "A recessive disease affects 1 in 10,000 people. How do I get the carriers?",
    (c) => [say("Work backward from the affected people, because they are $q^2$."), draw(c, "Finding carriers", "work_steps", "steps", { problem: "A recessive disease affects $1$ in $10{,}000$ people. What fraction are carriers?", steps: [{ title: "Name what you were given", body: "Affected people are homozygous recessive: $q^2 = 10^{-4}$" }, { title: "Take the root", body: "$q = 10^{-2} = 0.01$, so $p = 0.99 \\approx 1$" }, { title: "Carriers are 2pq", body: "$2pq \\approx 2(1)(0.01) = 0.02$" }], answer: "About 2 percent, or 1 in 50" }), show(c, "Allele and genotype frequencies", "hardy_weinberg", { q: 0.01 }), say("Notice that carriers are 200 times more common than affected people. That surprises everyone.")]] },
  { ago: 0, hour: -2, title: "Fixing my kinetics mistakes", cat: "1A", mode: "tutor", turns: [
    "Look at my mistake log. Why do I keep missing enzyme kinetics?",
    (c) => [tool("list_mistakes", { category: "1A" }, {}), look("enzyme inhibition Km Vmax", "Enzyme kinetics", "Enzyme inhibitor"), say("I see a pattern: you know the definitions, but you read the graph before deciding **what the inhibitor binds**. Decide that first and the graph follows."),
      draw(c, "Where each inhibitor binds", "draw_diagram", "diagram", { layout: "flow", nodes: [{ id: "s", label: "Substrate", tone: "input" }, { id: "e", label: "Free enzyme", tone: "key" }, { id: "es", label: "Enzyme + substrate", tone: "key" }, { id: "p", label: "Product", tone: "output" }, { id: "c", label: "Competitive", note: "active site", tone: "stop" }, { id: "u", label: "Uncompetitive", note: "only once substrate is bound", tone: "stop" }], edges: [{ from: "s", to: "es" }, { from: "e", to: "es" }, { from: "es", to: "p" }, { from: "c", to: "e", kind: "inhibits" }, { from: "u", to: "es", kind: "inhibits" }] }),
      show(c, "Enzyme kinetics", "enzyme_kinetics", { inhibitor: "competitive", inhibitor_ratio: 2 }), say(`Switch the inhibitor type and predict the curve before you look. See ${L("Enzyme kinetics")}.`)],
    "ok test me, make it hard",
    (c) => [quiz(c, "Inhibitors, harder", [
      { category: "1A", stem: "Drug X lowers both $V_{\\text{max}}$ and $K_m$ by half. Which statement best explains this?", choices: ["It binds only the enzyme-substrate complex", "It binds the active site of the free enzyme", "It binds free enzyme and complex equally well", "It destroys half of the enzyme"], answer: 0, explanation: "Equal drops in both are the signature of uncompetitive inhibition." },
      { category: "1A", stem: "A competitive inhibitor is present at $[I] = K_i$. By what factor does the apparent $K_m$ change?", choices: ["It halves", "It does not change", "It doubles", "It triples"], answer: 2, explanation: "Apparent $K_m = K_m(1 + [I]/K_i) = 2K_m$." },
      { category: "1A", stem: "On a Lineweaver-Burk plot, two lines cross on the y-axis. What was added?", choices: ["An uncompetitive inhibitor", "A competitive inhibitor", "A pure noncompetitive inhibitor", "More enzyme"], answer: 1, explanation: "The same y-intercept means the same $1/V_{\\text{max}}$, so only the apparent $K_m$ changed." },
      { category: "1A", stem: "An irreversible inhibitor inactivates 40 percent of an enzyme sample. Compared with the untreated sample, the rest has:", choices: ["Lower $V_{\\text{max}}$ and the same $K_m$", "The same $V_{\\text{max}}$ and higher $K_m$", "Lower $V_{\\text{max}}$ and higher $K_m$", "No change in either"], answer: 0, explanation: "Fewer working enzymes lower $V_{\\text{max}}$. Each one that is left still has the same affinity." }], [0, 2]),
      say("Two done, both right, and those were the hard ones. Finish the last two when you are ready.")]] },
];
