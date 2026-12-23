// Study text for places that cannot draw formulas, such as a spreadsheet cell: "C$_{4}$H$_{8}$" becomes "C₄H₈"
import { tex } from "./tex";

const names = "alpha α beta β gamma γ delta δ epsilon ε varepsilon ε zeta ζ eta η theta θ kappa κ lambda λ mu μ nu ν pi π rho ρ sigma σ tau τ phi φ varphi φ chi χ psi ψ omega ω Gamma Γ Delta Δ Theta Θ Lambda Λ Sigma Σ Phi Φ Psi Ψ Omega Ω sum Σ int ∫ infty ∞ circ ° degree ° prime ′ partial ∂ hbar ħ ell ℓ angstrom Å".split(" ");
const signs = "times × cdot · div ÷ pm ± approx ≈ sim ~ le ≤ leq ≤ ge ≥ geq ≥ ne ≠ neq ≠ ll ≪ gg ≫ propto ∝ equiv ≡ to → rightarrow → longrightarrow → Rightarrow ⇒ leftarrow ← leftrightarrow ↔ rightleftharpoons ⇌ uparrow ↑ downarrow ↓".split(" ");
const pairs = (l: string[], f = (x: string) => x) => l.flatMap((k, i) => (i % 2 ? [] : [[k, f(l[i + 1])] as [string, string]]));
const WORD = new Map([...pairs(names), ...pairs(signs, (x) => ` ${x} `)]);
const SUP: Record<string, string> = { "+": "⁺", "-": "⁻", "−": "⁻", "–": "⁻", "°": "°", "′": "′", "*": "*", n: "ⁿ", "(": "⁽", ")": "⁾" }, SUB: Record<string, string> = { "+": "₊", "-": "₋", "−": "₋", "–": "₋", "(": "₍", ")": "₎" };
[..."⁰¹²³⁴⁵⁶⁷⁸⁹"].forEach((c, i) => (SUP[i] = c)); [..."₀₁₂₃₄₅₆₇₈₉"].forEach((c, i) => (SUB[i] = c));
const small = (x: string, map: Record<string, string>, else_: (x: string) => string) => { const c = [...x.replace(/\s/g, "")]; return c.every((k) => map[k]) ? c.map((k) => map[k]).join("") : else_(x.trim()); };
const group = (x: string) => (/[\s+\-−×·/]/.test(x.trim()) ? `(${x.trim()})` : x.trim());

function formula(x: string): string {
  x = x.replace(/\\(begin|end)\{[^}]*\}(\{[lcr| ]*\})?/g, " ").replace(/\\(left|right|displaystyle|limits|big|Big)(?![a-z])/g, "").replace(/\\\\/g, "; ").replace(/\\[,;:! ]|~|&/g, " ")
    .replace(/\\([A-Za-z]+) ?/g, (m, w) => WORD.get(w) ?? m);
  for (let was = ""; was !== x; ) { // from the inside out
    was = x;
    x = x.replace(/\\(?:text|textbf|textit|mathrm|mathbf|mathit|mathsf|boldsymbol|operatorname)\s*\{([^{}]*)\}/g, "$1")
      .replace(/\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, (_, a, b) => `${group(a)}/${group(b)}`).replace(/\\sqrt\s*\{([^{}]*)\}/g, (_, a) => `√${group(a)}`).replace(/\\(?:hat|bar|vec|overline|underline|dot)\s*\{([^{}]*)\}/g, "$1")
      .replace(/\^(?:\{([^{}]*)\}|([\w+\-−*°′]))/g, (_, a, b) => small(a ?? b, SUP, (k) => (/^(st|nd|rd|th)$/.test(k) ? k : `^${group(k)}`))).replace(/(?<!\\)_(?:\{([^{}]*)\}|([\w+\-−]))/g, (_, a, b) => small(a ?? b, SUB, (k) => k))
      .replace(/(?<!\\(?:[a-z]+)|\})\{([^{}]*)\}/gi, "$1");
  }
  return x.replace(/\\([%$#&_{}])/g, "$1").replace(/\\([A-Za-z]+)/g, "$1").replace(/[{}]/g, "").replace(/\s+/g, " ").trim();
}

export function plain(s: string): string {
  if (!/[$*\\`\]]/.test(s)) return s;
  return tex(s)
    .replace(/```smiles\n([\s\S]*?)\n```/g, "Structure: $1").replace(/!\[([^\]]*)\]\([^)]*\)/g, (_, alt) => alt || "(picture)").replace(/\[([^\]]+)\]\((?:https?:|\/)[^)]*\)/g, "$1")
    .replace(/\$\$((?:\\[^]|[^$\\])+)\$\$|(?<!\\)\$((?:\\.|[^$\\\n])+)\$/g, (_, a, b) => formula(a ?? b))
    .replace(/\*\*(.+?)\*\*/g, "$1").replace(/(?<![\w*\\])\*([^*\n]+)\*(?!\w)/g, "$1").replace(/\\([\\`*_{}[\]()#+\-.!$|<>~])/g, "$1").trim();
}
// A search result can start or stop in the middle of a formula
export const excerpt = (s: string) => {
  if (s.split("$$").length % 2 === 0 && !/[^$]\$\$[_^]/.test(s)) s = `${s.slice(0, s.lastIndexOf("$$"))}…`;
  if ((s.match(/(?<!\\)\$/g)?.length ?? 0) % 2) { const i = s.indexOf("$"); s = /[{}\\^_]/.test(s.slice(0, i)) ? `…${s.slice(i + 1)}` : `${s.slice(0, s.lastIndexOf("$"))}…`; }
  return plain(s).replace(/[*#$\\|>]/g, "").replace(/\s+/g, " ");
};
