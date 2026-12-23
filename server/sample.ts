// A finished session to look around in, clearly marked as a sample. Written by hand; no AI is called.
import { db, now, uid } from "./db.ts";
import { checkSpec } from "./visual-specs.ts";
import { emit } from "./bus.ts";
import * as practice from "./practice.ts";

const ID = "samplesession";
export function sampleChat() {
  if (db.query("SELECT 1 FROM chats WHERE id=?").get(ID)) return { id: ID };
  const t = now(), visual = (title: string, tool: string, model: string, params: any) => {
    checkSpec(model, params); const id = uid();
    db.query("INSERT INTO visuals(id,title,kind,spec,status,chat_id,created) VALUES(?,?,?,?,?,?,?)").run(id, title, "interactive", JSON.stringify({ model, params }), "ready", ID, t);
    return { type: "tool", id: uid(), name: tool, status: "done", input: { title }, result: { visual_id: id } };
  };
  const say = (text: string) => ({ type: "text", text }), sec = db.query("SELECT id,title FROM sections WHERE source!='openstax' AND category='1A' AND title LIKE '%nzyme%' ORDER BY length(title) LIMIT 1").get() as any;
  db.transaction(() => {
    db.query("INSERT INTO chats(id,title,provider,mode,created,updated,category) VALUES(?,?,?,?,?,?,?)").run(ID, "Enzyme inhibition", null, "tutor", t, t, "1A");
    const add = (role: string, parts: any[], at: number, ms?: number) => db.query("INSERT INTO messages(id,chat_id,role,parts,created,meta) VALUES(?,?,?,?,?,?)").run(uid(), ID, role, JSON.stringify(parts), at, JSON.stringify({ sample: true, mode: "tutor", ...(ms && { ms }) }));
    add("user", [say("I keep mixing up competitive and noncompetitive inhibitors. Can you show me?")], t - 90000);
    add("assistant", [
      say(`The whole difference is **where the inhibitor sits**.\n\nA competitive inhibitor takes the active site. Add enough substrate and it gets crowded out, so $V_{\\text{max}}$ stays the same, but you need more substrate to get there: apparent $K_m$ goes up.\n\nA noncompetitive inhibitor binds somewhere else, whether or not substrate is there. Extra substrate cannot rescue those enzymes, so $V_{\\text{max}}$ drops while $K_m$ stays put.${sec ? ` For more, read [${sec.title}](/library/${sec.id}).` : ""}`),
      visual("Cover the labels and say each one", "draw_diagram", "diagram", { layout: "flow", nodes: [{ id: "e", label: "Free enzyme", tone: "key" }, { id: "s", label: "Substrate", tone: "input" }, { id: "es", label: "Enzyme + substrate" }, { id: "p", label: "Product", tone: "output" }, { id: "c", label: "Competitive inhibitor", note: "active site", tone: "stop" }, { id: "n", label: "Noncompetitive inhibitor", note: "allosteric site", tone: "stop" }], edges: [{ from: "s", to: "es" }, { from: "e", to: "es" }, { from: "es", to: "p" }, { from: "c", to: "e", kind: "inhibits" }, { from: "n", to: "es", kind: "inhibits" }] }),
      say("The exam loves to put this in a table and ask you to name the inhibitor."),
      visual("Inhibitors side by side", "compare", "compare", { columns: ["Competitive", "Noncompetitive", "Uncompetitive"], rows: [{ label: "Binds", cells: ["Active site", "Allosteric site, with or without substrate", "Only the enzyme-substrate complex"] }, { label: "Vmax", cells: ["Same", "Lower", "Lower"] }, { label: "Km", cells: ["Higher", "Same", "Lower"] }, { label: "More substrate helps?", cells: ["Yes", "No", "No"] }] }),
    ], t - 80000, 14200);
    add("user", [say("Now test me with data like the real exam.")], t - 60000);
    const ids = (db.query("SELECT id FROM questions WHERE passage_id IS NULL AND category IN ('1A','1D') AND stem LIKE '%inhibit%' ORDER BY key LIKE 'omc-%' DESC, id LIMIT 3").all() as any[]).map((q) => q.id);
    add("assistant", [
      say("Here is an experiment. Read the axes first, then decide which drug is competitive."),
      visual("Reaction rate with two drugs", "draw_figure", "figure", { kind: "line", x_label: "Substrate (mM)", y_label: "Rate (µmol/min)", series: [{ label: "No drug", points: [0, 1, 2, 5, 10, 20, 40].map((x) => ({ x, y: +((100 * x) / (2 + x)).toFixed(1) })) }, { label: "Drug A", points: [0, 1, 2, 5, 10, 20, 40].map((x) => ({ x, y: +((100 * x) / (8 + x)).toFixed(1) })) }, { label: "Drug B", points: [0, 1, 2, 5, 10, 20, 40].map((x) => ({ x, y: +((50 * x) / (2 + x)).toFixed(1) })) }], caption: "Drug A climbs toward the same maximum. Drug B levels off at half.", source: "invented for practice" }),
      ...(ids.length ? [say("Drug A is the competitive one. Now try these from the question bank:"), { type: "tool", id: uid(), name: "create_quiz", status: "done", input: { title: "Inhibitor check", questions: ids.length }, result: { quiz_id: practice.createQuiz("Inhibitor check", ids, ID) } }] : []),
    ], t - 50000, 21800);
  })();
  emit({ type: "chats" }); return { id: ID };
}
