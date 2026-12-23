// Converts OpenStax CNXML to Markdown with LaTeX maths.
export type Node = { tag: string; attrs: Record<string, string>; kids: (Node | string)[] };

const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decode = (s: string) =>
  s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => (e[0] === "#" ? String.fromCodePoint(e[1] === "x" ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e] ?? m));

export function parseXml(src: string): Node {
  const root: Node = { tag: "#root", attrs: {}, kids: [] };
  const stack = [root];
  const re = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[([\s\S]*?)\]\]>|<!DOCTYPE[^>]*>|<\/([\w:.-]+)\s*>|<([\w:.-]+)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g;
  for (let m; (m = re.exec(src)); ) {
    const top = stack[stack.length - 1];
    if (m[1] != null) top.kids.push(m[1]);
    else if (m[2]) { if (stack.length > 1) stack.pop(); }
    else if (m[3]) {
      const attrs: Record<string, string> = {};
      for (const a of m[4].matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) attrs[a[1]] = decode(a[2] ?? a[3]);
      const n: Node = { tag: m[3].replace(/^\w+:/, ""), attrs, kids: [] };
      top.kids.push(n);
      if (!m[5]) stack.push(n);
    } else if (m[6]) top.kids.push(decode(m[6]));
  }
  return root;
}

export const find = (n: Node, tag: string): Node | undefined => {
  for (const k of n.kids) if (typeof k !== "string") { if (k.tag === tag) return k; const r = find(k, tag); if (r) return r; }
};
export const findAll = (n: Node, tag: string, out: Node[] = []): Node[] => {
  for (const k of n.kids) if (typeof k !== "string") { if (k.tag === tag) out.push(k); findAll(k, tag, out); }
  return out;
};
export const child = (n: Node, tag: string) => n.kids.find((k): k is Node => typeof k !== "string" && k.tag === tag);
export const text = (n: Node | string): string => (typeof n === "string" ? n : n.kids.map(text).join(""));

const SYM: Record<string, string> = {
  "−": "-", "–": "-", "×": "\\times ", "·": "\\cdot ", "⋅": "\\cdot ", "±": "\\pm ", "≈": "\\approx ", "≤": "\\le ", "≥": "\\ge ", "≠": "\\ne ", "→": "\\rightarrow ", "⟶": "\\longrightarrow ",
  "⇌": "\\rightleftharpoons ", "∞": "\\infty ", "∝": "\\propto ", "Δ": "\\Delta ", "∆": "\\Delta ", "α": "\\alpha ", "β": "\\beta ", "γ": "\\gamma ", "δ": "\\delta ", "ε": "\\varepsilon ", "θ": "\\theta ", "λ": "\\lambda ",
  "μ": "\\mu ", "µ": "\\mu ", "π": "\\pi ", "ρ": "\\rho ", "σ": "\\sigma ", "τ": "\\tau ", "φ": "\\varphi ", "ϕ": "\\phi ", "ω": "\\omega ", "Ω": "\\Omega ", "η": "\\eta ", "Σ": "\\Sigma ", "°": "^\\circ ", "√": "\\surd ",
  "{": "\\{", "}": "\\}", "%": "\\%", "#": "\\#", "&": "\\&", "$": "\\$", "_": "\\_", "\u00a0": "~", "\u2062": "", "\u2061": "", "…": "\\ldots ", "′": "'", "∑": "\\sum ", "→\u20d7": "\\vec ", "∣": "|", "ℓ": "\\ell ", "ν": "\\nu ", "ψ": "\\psi ", "↔": "\\leftrightarrow ", "⇒": "\\Rightarrow ",
};
const sym = (s: string) => [...s].map((c) => SYM[c] ?? c).join("");
const words = (s: string) => {
  const t = s.replace(/\s+/g, " ");
  if (!t.trim()) return t ? "\\;" : "";
  if (/^[\s\d.,+=()/-]+$/.test(t)) return t;
  // text mode cannot hold maths symbols, so split them out
  return t.split(/([^\x20-\x7e]+|[{}%#&$_^~\\])/).map((p, i) => (!p ? "" : i % 2 ? sym(p) : `\\text{${p}}`)).join("");
};

export function mathml(n: Node | string): string {
  if (typeof n === "string") return sym(n.trim());
  const k = n.kids.filter((x) => typeof x !== "string" || x.trim());
  const a = (i: number) => (k[i] == null ? "" : mathml(k[i]));
  const all = () => k.map(mathml).join("");
  switch (n.tag) {
    case "mtext": return words(text(n));
    case "mi": { const t = text(n).trim(); return t.length > 1 && /^[A-Za-z]+$/.test(t) ? `\\text{${t}}` : sym(t); }
    case "mn": return sym(text(n).trim());
    case "mo": return sym(text(n).trim());
    case "mspace": return parseFloat(n.attrs.width ?? "0") > 0 ? "\\," : "";
    case "msub": return `{${a(0)}}_{${a(1)}}`;
    case "msup": return `{${a(0)}}^{${a(1).replace(/^\^\\circ $/, "\\circ")}}`;
    case "msubsup": return `{${a(0)}}_{${a(1)}}^{${a(2)}}`;
    case "mfrac": return `\\frac{${a(0)}}{${a(1)}}`;
    case "msqrt": return `\\sqrt{${all()}}`;
    case "mroot": return `\\sqrt[${a(1)}]{${a(0)}}`;
    case "mover": { const o = a(1).trim(); return /^[¯‾-]$|^\u0304$/.test(o) ? `\\overline{${a(0)}}` : /rightarrow/.test(o) ? `\\vec{${a(0)}}` : `\\overset{${o}}{${a(0)}}`; }
    case "munder": return `\\underset{${a(1)}}{${a(0)}}`;
    case "munderover": return `{${a(0)}}_{${a(1)}}^{${a(2)}}`;
    case "mfenced": { const o = n.attrs.open ?? "(", c = n.attrs.close ?? ")"; return `\\left${o === "{" ? "\\{" : o || "."}${k.map(mathml).join(n.attrs.separators === "" ? "" : ",")}\\right${c === "}" ? "\\}" : c || "."}`; }
    case "mtable": return `\\begin{array}{${"l".repeat(Math.max(1, ...findAll(n, "mtr").map((r) => r.kids.filter((x) => typeof x !== "string").length)))}}${k.map(mathml).join("\\\\")}\\end{array}`;
    case "mtr": return k.map(mathml).join("&");
    case "menclose": return /strike/.test(n.attrs.notation ?? "") ? `\\cancel{${all()}}` : all();
    case "annotation": case "annotation-xml": return "";
    default: return all();
  }
}

type Ctx = { media: (src: string) => string };
const ws = (s: string) => s.replace(/\s+/g, " ");

function inline(n: Node | string, c: Ctx): string {
  if (typeof n === "string") return ws(n).replace(/([*_`$[\]])/g, "\\$1");
  const all = () => n.kids.map((k) => inline(k, c)).join("");
  const wrap = (m: string) => { const t = all(); const [, a, b, z] = t.match(/^(\s*)([\s\S]*?)(\s*)$/)!; return b ? `${a}${m}${b}${m}${z}` : t; };
  switch (n.tag) {
    case "math": return `$${mathml(n).trim()}$`;
    case "term": return wrap("**");
    case "emphasis": return n.attrs.effect === "bold" ? wrap("**") : n.attrs.effect === "underline" ? all() : wrap("*");
    case "sub": return `$_{${words(text(n))}}$`;
    case "sup": return `$^{${words(text(n))}}$`;
    case "link": { const t = all().trim(); return n.attrs.url && t ? `[${t}](${n.attrs.url})` : t || (n.attrs["target-id"] ? "the figure" : "another section"); }
    case "newline": case "space": return " ";
    case "footnote": return "";
    case "list": return n.kids.filter((k) => typeof k !== "string").map((k) => inline(k, c)).join("; ");
    case "media": case "figure": return "";
    default: return all();
  }
}

export function block(n: Node, c: Ctx, depth = 2): string {
  const kids = () => n.kids.map((k) => (typeof k === "string" ? (k.trim() ? ws(k) : "") : block(k, c, depth))).filter(Boolean).join("\n\n");
  switch (n.tag) {
    case "title": case "label": case "metadata": case "glossary": case "exercise": case "iframe": return "";
    case "para": {
      const t = child(n, "title");
      const body = n.kids.filter((k) => k !== t).map((k) => (typeof k !== "string" && ["equation", "list", "figure", "table", "note"].includes(k.tag) ? `\n\n${block(k, c, depth)}\n\n` : inline(k, c))).join("").replace(/^ +/gm, "");
      return (t ? `**${text(t).trim()}.** ` : "") + body.trim();
    }
    case "section": {
      if (/multiple-choice|critical-thinking|review-questions|free-response|visual-exercise|art-exercise|key-equations|section-exercises|problems|conceptual-questions|further-research|references|interactive/.test(n.attrs.class ?? "")) return "";
      const t = child(n, "title");
      const body = n.kids.filter((k) => k !== t).map((k) => (typeof k === "string" ? "" : block(k, c, depth + 1))).filter(Boolean).join("\n\n");
      return body ? `${t ? `${"#".repeat(Math.min(depth, 4))} ${ws(text(t)).trim()}\n\n` : ""}${body}` : "";
    }
    case "equation": { const m = find(n, "math"); return m ? `$$${mathml(m).trim()}$$` : kids(); }
    case "math": return `$$${mathml(n).trim()}$$`;
    case "list": return n.kids.filter((k): k is Node => typeof k !== "string" && k.tag === "item").map((k, i) => `${n.attrs["list-type"] === "enumerated" ? `${i + 1}.` : "-"} ${k.kids.map((x) => (typeof x !== "string" && x.tag === "list" ? "\n" + block(x, c, depth).replace(/^/gm, "  ") : inline(x, c))).join("").trim()}`).join("\n");
    case "figure": case "subfigure": {
      const im = findAll(n, "image")[0], cap = child(n, "caption"), alt = find(n, "media")?.attrs.alt ?? "";
      const capText = cap ? cap.kids.map((k) => inline(k, c)).join("").trim() : "";
      return im?.attrs.src ? `![${ws(alt).replace(/[[\]]/g, "").slice(0, 300)}](${c.media(im.attrs.src)})${capText ? `\n\n*Figure: ${capText.replace(/\*/g, "")}*` : ""}` : capText;
    }
    case "media": { const im = find(n, "image"); return im?.attrs.src ? `![${ws(n.attrs.alt ?? "").replace(/[[\]]/g, "").slice(0, 300)}](${c.media(im.attrs.src)})` : ""; }
    case "table": {
      const rows = findAll(n, "row").map((r) => r.kids.filter((k): k is Node => typeof k !== "string" && k.tag === "entry").map((e) => e.kids.map((k) => inline(k, c)).join("").replace(/\|/g, "\\|").trim() || " "));
      if (!rows.length) return "";
      const w = Math.max(...rows.map((r) => r.length));
      const line = (r: string[]) => `| ${Array.from({ length: w }, (_, i) => r[i] ?? " ").join(" | ")} |`;
      return [line(rows[0]), `|${" --- |".repeat(w)}`, ...rows.slice(1).map(line)].join("\n");
    }
    case "note": case "example": { const t = child(n, "title"); const b = kids(); return b ? `${t ? `**${ws(text(t)).trim()}**\n\n` : ""}${b}`.replace(/^/gm, "> ") : ""; }
    default: return kids();
  }
}
export const inlineMd = (n: Node, c: Ctx) => n.kids.map((k) => inline(k, c)).join("").trim();
