// Numbers and labels in pictures: how they read, how much room they need, and which side they go on
export const wrap = (s: string, n: number) => { const out: string[] = []; let l = ""; for (const w of s.split(/\s+/)) { if (l && (l + " " + w).length > n) { out.push(l); l = w; } else l = l ? `${l} ${w}` : w; } out.push(l); return out; };
const sup = (n: number) => String(n).replace(/./g, (c) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[+c] ?? "⁻");
export const nf = (v: number) => { if (!isFinite(v)) return "–"; if (v === 0 || (Math.abs(v) < 1e4 && Math.abs(v) >= 0.01)) return String(+v.toPrecision(3)); const [m, e] = v.toExponential(1).split("e"); return `${+m!}×10${sup(+e!)}`; };
// About how wide a label is, a little over so nothing touches
export const long = (s: string, size = 12) => [...s].length * size * 0.56;
// The name beside an axis, on up to three lines, and the room that it and the numbers need
export function side(name: string, nums: string[], h: number, least: number) { const n = Math.max(12, Math.floor(h / 6.7)), all = wrap(name, n).flatMap((l) => l.match(new RegExp(`.{1,${n}}`, "gu")) ?? []), lines = all.slice(0, 3); if (all.length > 3) lines[2] = `${lines[2]!.slice(0, n - 1).trimEnd()}…`; return { lines, L: Math.max(least, Math.ceil(lines.length * 14 + 14 + Math.max(0, ...nums.map((t) => long(t))))) }; }
// Group names under bars: on up to three lines, or tilted when a word is wider than its bar's place. `drop` is the room they need below the axis.
export function under(cats: string[], band: number, left: number) {
  const cut = (ls: string[], n: number, most: number) => { const out = ls.slice(0, most).map((l) => (l.length > n ? `${l.slice(0, n - 1).trimEnd()}…` : l)); if (ls.length > most && !out[most - 1]!.endsWith("…")) out[most - 1] = `${out[most - 1]!.slice(0, n - 1).trimEnd()}…`; return out; };
  const flat = Math.floor((band - 4) / 6.72); if (cats.every((c) => c.split(/\s+/).every((w) => w.length <= flat))) { const rows = cats.map((c) => cut(wrap(c, flat), flat, 3)); return { rows, tilt: false, drop: 16 + 13 * (Math.max(1, ...rows.map((r) => r.length)) - 1) }; }
  const n = Math.max(6, Math.min(22, Math.floor((left + band / 2) / 0.82 / 6.72))), rows = cats.map((c) => cut(wrap(c, n), n, band >= 46 ? 2 : 1)); return { rows, tilt: true, drop: 16 + Math.ceil(0.58 * Math.max(0, ...rows.flat().map((l) => long(l)))) + (band >= 46 ? 10 : 0) };
}
// A label goes on the side asked for, unless it would run off the picture there
export const beside = (x: number, s: string, at: string | undefined, a: number, b: number): "l" | "r" => { const l = x - 10 - long(s, 13) >= a, r = x + 10 + long(s, 13) <= b; return at === "l" ? (l || !r ? "l" : "r") : r || !l ? "r" : "l"; };
// Names for upright lines: flipped at the right edge, and left out where one would cover another
export function names(ls: { x: number; label: string }[], b: number) { const took: [number, number][] = []; return ls.map((l) => { const w = long(l.label), tries: [number, number][] = [[l.x + 5, l.x + 5 + w], [l.x - 5 - w, l.x - 5]]; const ok = tries.find(([p, q]) => q <= b && !took.some(([c, d]) => p < d + 4 && q > c - 4)); if (!ok) return null; took.push(ok); return ok === tries[0] ? "start" : "end"; }); }
