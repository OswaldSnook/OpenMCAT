import { expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseAst } from "rolldown/parseAst";
// A component made inside another one is a new kind of thing at every redraw, so React throws the old one away.
// Menus close, fields lose the cursor and animations restart. An animated visual redraws 60 times a second.
export function nested(name: string, code: string) {
  const out: string[] = [], fn = (n: any) => /^(ArrowFunctionExpression|FunctionExpression|FunctionDeclaration)$/.test(n.type);
  const walk = (n: any, made: Map<string, number>, inside: boolean) => {
    if (!n || typeof n !== "object") return; if (Array.isArray(n)) return n.forEach((x) => walk(x, made, inside));
    if (typeof n.type !== "string") return;
    if (fn(n)) { made = new Map(made); inside = true; }
    if (inside && n.type === "VariableDeclarator" && n.id.type === "Identifier" && n.init && fn(n.init)) made.set(n.id.name, n.start);
    if (inside && n.type === "FunctionDeclaration" && n.id) made.set(n.id.name, n.start);
    if (n.type === "JSXOpeningElement" && n.name.type === "JSXIdentifier" && /^[A-Z]/.test(n.name.name) && made.has(n.name.name)) out.push(`${name}:${code.slice(0, made.get(n.name.name)).split("\n").length} <${n.name.name}>`);
    for (const k in n) if (k !== "type") walk(n[k], made, inside);
  };
  walk(parseAst(code, { lang: "tsx" } as any), new Map(), false); return [...new Set(out)];
}
test("no part of the screen is rebuilt at every redraw", () => {
  expect(nested("x", "function A() { const B = () => <i />; return <B />; }")).toEqual(["x:1 <B>"]); expect(nested("x", "const B = () => <i />; function A() { return <B />; }")).toEqual([]);
  const dir = join(import.meta.dir, "../web/src"); expect(readdirSync(dir).filter((f) => f.endsWith(".tsx")).flatMap((f) => nested(f, readFileSync(join(dir, f), "utf8")))).toEqual([]);
});

// Same numbers every time, so a failure can be repeated
const dice = (seed: number) => () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
test("diagrams: nothing is drawn outside the picture, whatever the shape or the room", async () => {
  const { flow, cycle } = await import("../web/src/graph.ts"), bad: string[] = [];
  const check = (what: string, g: any) => {
    const x1 = g.x0 + g.W, y1 = g.y0 + g.H, out = (x: number, y: number) => !(x >= g.x0 && x <= x1 && y >= g.y0 && y <= y1);
    for (const n of g.ns) if (out(n.x - n.w / 2, n.y - n.h / 2) || out(n.x + n.w / 2, n.y + n.h / 2)) bad.push(`${what}: box ${n.id}`);
    for (const e of g.es) { const p = (e.d.match(/-?\d+(\.\d+)?(e-?\d+)?/g) ?? []).map(Number); for (let i = 0; i < p.length; i += 2) if (out(p[i], p[i + 1])) { bad.push(`${what}: arrow ${e.from} to ${e.to}`); break; } if (e.label && (out(e.lx - e.label.length * 3.3, e.ly) || out(e.lx + e.label.length * 3.3, e.ly))) bad.push(`${what}: label ${e.label}`); }
  };
  for (let s = 1; s <= 250; s++) {
    const r = dice(s), n = 2 + Math.floor(r() * 11), words = () => ["dopamine", "receptor", "loss", "of", "a", "downregulation", "ATP", "membrane"].filter(() => r() < 0.35).join(" ") || "cell";
    const nodes = Array.from({ length: n }, (_, i) => ({ id: `n${i}`, label: words(), ...(r() < 0.5 && { note: words() }), ...(r() < 0.2 && { tone: "input" }) })), edges = Array.from({ length: Math.floor(r() * n * 1.8) + 1 }, () => ({ from: `n${Math.floor(r() * n)}`, to: `n${Math.floor(r() * n)}`, ...(r() < 0.5 && { label: words() }) }));
    for (const room of [320, 620]) for (const dir of ["down", "right"]) check(`${s} ${dir} ${room}`, flow(nodes, edges, dir, room));
    check(`${s} cycle`, cycle(nodes, edges)); check(`${s} ring`, cycle(nodes, nodes.map((x, i) => ({ from: x.id, to: nodes[(i + 1) % n]!.id, label: i % 2 ? "makes" : undefined }))));
  }
  expect(bad).toEqual([]);
});

test("animations: no two share a name, since the later one silently replaces the first", async () => {
  const css = await Bun.file(new URL("../web/src/styles.css", import.meta.url)).text(), names = [...css.matchAll(/@keyframes\s+([\w-]+)/g)].map((m) => m[1]!);
  expect(names.length).toBeGreaterThan(3); expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
});

test("chart labels stay in the picture and off each other", async () => {
  const { beside, long, names, nf, side, under } = await import("../web/src/label.ts"), { near } = await import("../web/src/models2.tsx"), r = dice(7);
  expect([4e9, 0.0039, 12345, 0, 0.01, -2.5e-7, 9999, NaN].map(nf)).toEqual(["4×10⁹", "3.9×10⁻³", "1.2×10⁴", "0", "0.01", "-2.5×10⁻⁷", "10000", "–"]);
  for (let i = 0; i < 400; i++) {
    const b = 280 + r() * 600, x = 54 + r() * (b - 54), s = "x".repeat(1 + r() * 12), at = beside(x, s, r() < 0.5 ? "l" : "r", 54, b), w = long(s, 13); expect(at === "l" ? x - 10 - w >= 54 : x + 10 + w <= b).toBe(true);
    const ls = Array.from({ length: 3 }, (_, k) => ({ x: 54 + ((b - 70) * (k + 1) * r()) / 3, label: `${k} t½` })), put = names(ls, b), at2 = ls.flatMap((l, k) => (put[k] ? [put[k] === "end" ? [l.x - 5 - long(l.label), l.x - 5] : [l.x + 5, l.x + 5 + long(l.label)]] : [])); expect(put[0]).not.toBeNull();
    at2.forEach(([p, q], k) => { expect(q!).toBeLessThanOrEqual(b); at2.slice(k + 1).forEach(([c, d]) => expect(p! < d! && q! > c!).toBe(false)); });
    const h = 180 + r() * 100, { lines, L } = side("word ".repeat(1 + r() * 40) + "y".repeat(r() * 60), ["-1.2×10⁻³"], h, 54); expect(lines.length).toBeLessThanOrEqual(3); expect(L).toBeGreaterThanOrEqual(54); for (const l of lines) expect(long(l)).toBeLessThanOrEqual(h + 14);
  }
  for (const [W, n] of [[280, 5], [410, 5], [410, 12], [900, 3], [280, 1]] as const) {
    const band = (W - 104) / n, u = under(Array.from({ length: n }, (_, i) => ["Control (saline)", "Propranolol + isoproterenol", "KO", "a b c d e f g h i j k l m n o p q r s t u v"][i % 4]!), band, 58); // names keep to their own place, or run down to the left without leaving the picture
    for (const l of u.rows.flat()) expect(u.tilt ? long(l) * 0.82 <= 58 + band / 2 + 1 : long(l) <= band).toBe(true); expect(u.drop).toBeLessThan(120);
  } expect(under(["Propranolol + isoproterenol"], 95, 58)).toMatchObject({ tilt: false, rows: [["Propranolol +", "isoproterenol"]] });
  expect(near([[250, 44], [150, 44], [100, 61], [75, 80]]).map((x) => x[0])).toEqual(["250, 150", "100", "75"]);
});
