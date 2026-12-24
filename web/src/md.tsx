import { memo, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import { Check, Copy, Eye, EyeOff } from "lucide-react";
import { go } from "./api";
import { fix, tex } from "./tex";

export function Smiles({ code }: { code: string }) {
  const ref = useRef<SVGSVGElement>(null), [bad, setBad] = useState(false);
  useEffect(() => {
    let live = true;
    import("smiles-drawer").then((m: any) => {
      const S = m.default ?? m; if (!live || !ref.current) return;
      const dark = document.documentElement.dataset.theme === "dark";
      ref.current.innerHTML = "";
      S.parse(code.trim(), (tree: any) => { try { new S.SvgDrawer({ width: 320, height: 220, bondThickness: 1.4, padding: 16 }).draw(tree, ref.current, dark ? "dark" : "light"); setBad(false); } catch { setBad(true); } }, () => setBad(true));
    }).catch(() => setBad(true));
    return () => { live = false; };
  }, [code]);
  // The picture stays in place while hidden, so the next piece of a streamed answer can still draw into it
  return <>{bad && <code>{code}</code>}<svg ref={ref} style={bad ? { display: "none" } : undefined} className="smiles" viewBox="0 0 320 220" role="img" aria-label={`Structure: ${code}`} /></>;
}

// The maths typesetter is a quarter of a megabyte, so it loads after the first screen
let katex: any = null, loading: Promise<void> | null = null; const subs = new Set<() => void>();
export const loadMath = () => (loading ??= Promise.all([import("rehype-katex"), import("katex/dist/katex.min.css")]).then(([m]) => { katex = m.default; subs.forEach((f) => f()); }));
const useMath = (need: boolean) => { const k = useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => katex); useEffect(() => { if (need) loadMath(); }, [need]); return k; };

// Cuts an answer into paragraphs, lists, tables and so on. While text streams in, only the last piece is redrawn.
export function pieces(s: string): string[] {
  const out: string[] = []; let cur: string[] = [], fence = "", math = false, gap = false, list = false; const item = /^\s{0,3}([-*+]|\d{1,9}[.)])\s/;
  for (const line of s.split("\n")) {
    if (gap && line.trim() && !/^(\s{2,}|\t)/.test(line) && !(list && item.test(line))) { out.push(cur.join("\n")); cur = []; }
    if (!cur.length) list = item.test(line);
    const f = line.match(/^\s*(`{3,}|~{3,})/)?.[1];
    if (fence) { if (f && f[0] === fence[0] && f.length >= fence.length) fence = ""; } else if (f) fence = f; else if (/^\s*>?\s*\$\$\s*$/.test(line)) math = !math;
    gap = !line.trim() && !fence && !math && cur.length > 0; if (line.trim() || cur.length) cur.push(line);
  }
  if (cur.length) out.push(cur.join("\n")); return out;
}
const text = (n: any): string => (typeof n === "string" ? n : Array.isArray(n) ? n.map(text).join("") : n?.props ? text(n.props.children) : "");
function CopyBtn({ get }: { get: () => string }) { const [ok, set] = useState(false); return <button type="button" className="icon-btn sm" title="Copy" aria-label="Copy" onClick={() => { navigator.clipboard.writeText(get()); set(true); setTimeout(() => set(false), 1400); }}>{ok ? <Check size={14} /> : <Copy size={14} />}</button>; }
// Any table in an answer can be covered and recalled, column by column
function Table({ children }: { children: any }) {
  const ref = useRef<HTMLTableElement>(null), [cover, setCover] = useState(false), tsv = () => [...ref.current!.rows].map((r) => [...r.cells].map((c) => c.innerText.trim()).join("\t")).join("\n");
  return <div className="table-tile"><div className="tile-acts"><button type="button" className="icon-btn sm" aria-pressed={cover} title={cover ? "Show everything" : "Cover answers, then click to reveal"} aria-label={cover ? "Show everything" : "Cover answers"} onClick={() => { ref.current!.querySelectorAll(".seen").forEach((x) => x.classList.remove("seen")); setCover(!cover); }}>{cover ? <Eye size={14} /> : <EyeOff size={14} />}</button><CopyBtn get={tsv} /></div>
    <div className="table-wrap"><table ref={ref} className={cover ? "covered" : ""} onClick={(e) => { if (cover) (e.target as HTMLElement).closest("tbody td:not(:first-child)")?.classList.toggle("seen"); }}>{children}</table></div></div>;
}
const COMPONENTS: any = {
  a: ({ href, children }: any) => href?.startsWith("/") ? <a href={href} onClick={(e) => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); go(href); }}>{children}</a> : <a href={href} target="_blank" rel="noreferrer noopener">{children}</a>,
  img: ({ src, alt }: any) => (src ? <img src={src} alt={alt ?? ""} loading="lazy" /> : null),
  table: ({ children }: any) => <Table>{children}</Table>,
  pre: ({ children }: any) => { const c = children?.props, lang = /language-([\w-]+)/.exec(c?.className ?? "")?.[1]; return lang === "smiles" ? <><Smiles code={String(c.children)} /><button type="button" className="chip in3d" onClick={() => go(`/model/structure?smiles=${encodeURIComponent(String(c.children).trim())}&title=${encodeURIComponent("Molecule in 3D")}`)}>See in 3D</button></> : <div className="code"><header>{lang ?? "text"}<CopyBtn get={() => text(c?.children)} /></header><pre>{children}</pre></div>; },
};
const GFM = [remarkGfm], BOTH = [remarkGfm, remarkMath], OPT = { throwOnError: false, strict: false };
const Piece = memo(({ s, k }: { s: string; k: any }) => { const m = k && s.includes("$"); return <Markdown remarkPlugins={m ? BOTH : GFM} rehypePlugins={m ? [[k, OPT]] : undefined} components={COMPONENTS}>{s}</Markdown>; });
export const Md = memo(({ children, className = "" }: { children: string; className?: string }) => {
  const s = useMemo(() => fix(tex(typeof children === "string" ? children : String(children ?? ""))), [children]), k = useMath(s.includes("$")), list = useMemo(() => (s.length < 400 ? [s] : pieces(s)), [s]);
  return <div className={`md ${className}`}>{list.map((x, i) => <Piece key={i} s={x} k={k} />)}</div>;
});

export function Cloze({ text, show }: { text: string; show: boolean }) {
  return <Md>{String(text ?? "").replace(/\{\{c\d+::([\s\S]*?)(?:::([\s\S]*?))?\}\}/g, (_, a, hint) => (show ? `**${a}**` : `**[${hint || "…"}]**`))}</Md>;
}
