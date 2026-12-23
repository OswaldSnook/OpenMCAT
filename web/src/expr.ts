// Small, safe expression parser for AI-supplied curves. No eval.
const FN: Record<string, (...a: number[]) => number> = { sin: Math.sin, cos: Math.cos, tan: Math.tan, exp: Math.exp, ln: Math.log, log: Math.log10, log10: Math.log10, sqrt: Math.sqrt, abs: Math.abs, min: Math.min, max: Math.max };
export function compile(src: string): (v: Record<string, number>) => number {
  const t = src.replace(/\*\*/g, "^").match(/\d+\.?\d*(?:e[+-]?\d+)?|\.\d+|[A-Za-z_]\w*|[-+*/^(),]/gi) ?? [];
  if (t.join("") !== src.replace(/\*\*/g, "^").replace(/\s+/g, "")) throw new Error(`Cannot read "${src}"`);
  let i = 0; type N = (v: Record<string, number>) => number;
  const eat = (x: string) => { if (t[i] !== x) throw new Error(`Expected ${x}`); i++; };
  const sum = (): N => { let a = prod(); while (t[i] === "+" || t[i] === "-") { const o = t[i++], l = a, r = prod(); a = o === "+" ? (v) => l(v) + r(v) : (v) => l(v) - r(v); } return a; };
  const prod = (): N => { let a = unary(); while (t[i] === "*" || t[i] === "/") { const o = t[i++], l = a, r = unary(); a = o === "*" ? (v) => l(v) * r(v) : (v) => l(v) / r(v); } return a; };
  const unary = (): N => { if (t[i] === "-") { i++; const a = unary(); return (v) => -a(v); } if (t[i] === "+") { i++; return unary(); } return pow(); };
  const pow = (): N => { const a = atom(); if (t[i] === "^") { i++; const b = unary(); return (v) => Math.pow(a(v), b(v)); } return a; };
  const atom = (): N => {
    const x = t[i++]; if (x == null) throw new Error("Unfinished expression");
    if (x === "(") { const a = sum(); eat(")"); return a; }
    if (/^[\d.]/.test(x)) { const n = +x; return () => n; }
    if (t[i] === "(" && Object.hasOwn(FN, x)) { i++; const a = [sum()]; while (t[i] === ",") { i++; a.push(sum()); } eat(")"); return (v) => FN[x](...a.map((f) => f(v))); }
    if (!/^[A-Za-z_]/.test(x)) throw new Error(`Unexpected ${x}`);
    if (x === "pi") return () => Math.PI; if (x === "e") return (v) => v.e ?? Math.E;
    return (v) => { if (!Object.hasOwn(v, x)) throw new Error(`Unknown name ${x}`); return v[x]; };
  };
  const r = sum(); if (i < t.length) throw new Error(`Unexpected ${t[i]}`); return r;
}
