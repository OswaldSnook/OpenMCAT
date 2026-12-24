// Where the boxes and arrows of a diagram go
import dagre from "@dagrejs/dagre";

export type N = { id: string; label: string; note?: string; tone?: string; x: number; y: number; w: number; h: number; lines: string[]; notes: string[] };
export const wrap = (s: string, n: number) => { const out: string[] = []; let l = ""; for (const w of s.split(/\s+/)) { if (l && (l + " " + w).length > n) { out.push(l); l = w; } else l = l ? `${l} ${w}` : w; } out.push(l); return out; };
const size = (n: any, slim = false): N => { const lines = wrap(n.label, slim ? 14 : 20), notes = n.note ? wrap(n.note, slim ? 19 : 26) : []; return { ...n, lines, notes, w: Math.max(72, Math.max(...lines.map((l) => l.length * 7.7), ...notes.map((l) => l.length * 6.3)) + 30), h: lines.length * 18 + notes.length * 15 + 20, x: 0, y: 0 }; };
const inside = (n: N, x: number, y: number, pad = 5) => Math.abs(x - n.x) < n.w / 2 + pad && Math.abs(y - n.y) < n.h / 2 + pad;
export const P = (pts: [number, number][]) => pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
const smooth = (p: [number, number][]) => { if (p.length < 3) return P(p); let d = `M${p[0][0]} ${p[0][1]}`; for (let i = 1; i < p.length - 1; i++) { const e = i === p.length - 2 ? p[i + 1] : [(p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2]; d += `Q${p[i][0]} ${p[i][1]} ${e[0]} ${e[1]}`; } return d; };

// The frame around everything drawn. Arrows count too: one that swings out past the last box used to be cut off.
function frame(ns: N[], es: { pts: [number, number][]; lx: number; ly: number; label?: string }[]) {
  const xs: number[] = [], ys: number[] = [], add = (x: number, y: number, w = 0, h = 0) => { xs.push(x - w / 2, x + w / 2); ys.push(y - h / 2, y + h / 2); };
  ns.forEach((n) => add(n.x, n.y, n.w, n.h)); es.forEach((e) => { e.pts.forEach(([x, y]) => add(x, y)); if (e.label) add(e.lx, e.ly, e.label.length * 6.8, 18); });
  const x0 = Math.min(...xs) - 12, y0 = Math.min(...ys) - 12; return { x0, y0, W: Math.max(...xs) + 12 - x0, H: Math.max(...ys) + 12 - y0 };
}
export function flow(nodes: any[], edges: any[], dir: string, room: number) {
  const run = (rankdir: string, slim = false) => {
    const g = new dagre.graphlib.Graph({ multigraph: true }); g.setGraph({ rankdir, nodesep: slim ? 14 : 26, ranksep: slim ? 40 : 46, edgesep: slim ? 10 : 20 }); g.setDefaultEdgeLabel(() => ({}));
    const ns = nodes.map((n) => size(n, slim)); ns.forEach((n) => g.setNode(n.id, { width: n.w, height: n.h }));
    edges.forEach((e, i) => g.setEdge(e.from, e.to, e.label ? { width: e.label.length * 6.6 + 12, height: 18, labelpos: "c" } : {}, String(i))); dagre.layout(g);
    ns.forEach((n) => { const q = g.node(n.id); n.x = q.x; n.y = q.y; });
    const es = edges.map((e, i) => { const q = g.edge(e.from, e.to, String(i)) as any, pts = q.points.map((p: any) => [p.x, p.y]) as [number, number][]; return { ...e, pts, d: smooth(pts), lx: q.x, ly: q.y }; });
    return { ns, es, ...frame(ns, es) };
  };
  // Too wide to read here: run it downward, and if that is not enough, make the boxes narrower
  const tries = [...(dir === "down" ? [] : [() => run("LR")]), () => run("TB"), () => run("TB", true)]; let best = tries[0]();
  for (const t of tries.slice(1)) { if (best.W <= Math.min(dir === "down" ? 1e4 : 800, room * 1.2)) break; const x = t(); if (x.W < best.W) best = x; }
  return best;
}
export function cycle(nodes: any[], edges: any[]) {
  const all = nodes.map((n) => size(n)), ring = all.filter((n) => n.tone !== "input" && n.tone !== "output"), core = ring.length > 2 ? ring : all, sideN = all.filter((n) => !core.includes(n)), k = core.length;
  const wide = Math.max(...core.map((n) => n.w)), R = Math.max(110, (k * (wide * 0.62 + 34)) / (2 * Math.PI), wide * 0.75 + 40), rx = R * 1.25;
  core.forEach((n, i) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / k; n.x = Math.cos(a) * rx; n.y = Math.sin(a) * R; });
  const used: Record<string, number> = {};
  sideN.forEach((n) => { const e = edges.find((x) => x.from === n.id || x.to === n.id), hub = core.find((c) => c.id === e?.from || c.id === e?.to) ?? core[0], a = Math.atan2(hub.y / R, hub.x / rx), m = (used[hub.id] = (used[hub.id] ?? 0) + 1), off = (m % 2 ? 1 : -1) * Math.ceil(m / 2) * 0.24; n.x = Math.cos(a + off) * (rx + hub.w / 2 + n.w / 2 + 44); n.y = Math.sin(a + off) * (R + hub.h / 2 + n.h / 2 + 34); });
  const es = edges.map((e) => {
    const a = all.find((n) => n.id === e.from)!, b = all.find((n) => n.id === e.to)!, i = core.indexOf(a), j = core.indexOf(b); let pts: [number, number][] = [];
    if (i >= 0 && j >= 0 && ((i + 1) % k === j || (j + 1) % k === i)) { const s = (i + 1) % k === j ? 1 : -1, t0 = -Math.PI / 2 + (i * 2 * Math.PI) / k; for (let q = 0; q <= 60; q++) { const t = t0 + (s * (q / 60) * 2 * Math.PI) / k; pts.push([Math.cos(t) * rx, Math.sin(t) * R]); } }
    else for (let q = 0; q <= 60; q++) pts.push([a.x + ((b.x - a.x) * q) / 60, a.y + ((b.y - a.y) * q) / 60]);
    pts = pts.filter(([x, y]) => !inside(a, x, y) && !inside(b, x, y)); if (pts.length < 2) pts = [[a.x, a.y], [b.x, b.y]]; const mid = pts[Math.floor(pts.length / 2)]; let [lx, ly] = mid;
    // Labels go inside the ring, where nothing covers them
    if (i >= 0 && j >= 0 && e.label) { const c = lx / rx, s = ly / R, w = e.label.length * 6.8; ly = s * (R - 10 - 30 * Math.abs(s)); lx = c * (rx - 12) - (Math.abs(c) < 0.15 ? 0 : (Math.sign(c) * w) / 2); }
    return { ...e, pts, d: P(pts), lx, ly };
  });
  return { ns: all, es, ...frame(all, es) };
}
