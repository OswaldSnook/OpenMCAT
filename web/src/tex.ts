// The textbooks' formulas were converted from MathML. Some habits of that converter stop KaTeX.
// Two formulas side by side, as in HCO$_{3}$$^{-}$, would read as the start of a $$ block, so they become one.
// "$40,000 and $75,000" is money, not a formula.
const MONEY = /^\$\d[^\\=^_{}]*\s[a-z]{2,}[,;.]?\s[^\\=^_{}]*\$$/i;
const RUN = /\$\$(?:\\[^]|[^$\\])*\$\$|((?:(?<!\\)\$(?:\\.|[^$\\\n])+\$|(?<!\\)\$\$(?=\$))+)/g, ONE = /\$((?:\\.|[^$\\\n])+)\$/g;
const joined = (s: string) => s.replace(RUN, (m, run) => !run ? m : MONEY.test(m) ? m.replace(/\$/g, "\\$") : `$${[...m.matchAll(ONE)].map((x) => x[1]).join("{}")}$`);
export const tex = (s: string) => {
  if (s.includes("$")) s = joined(s);
  return !s.includes("\\") ? s : s
    .replace(/\\\\(\s*)\[(?!\s*-?[\d.]+\s*(?:em|ex|pt|mu|cm|mm|in|pc|px)\s*\])/g, "\\\\$1{}[") // "\\ [NO]" is a new line, then a concentration
    .replace(/\\overset\{\^\}\{(\w)\}/g, "\\hat{$1}");
};
// Some models write \( \) and \[ \]; remark-math reads only dollar signs. The books use \[ \] for plain brackets, as in [Ne] or [O$_{3}$].
const FORMULA = /\\[a-z]|[=^_]/i;
export const fix = (s: string) => s
  .replace(/\\\[([\s\S]*?)\\\]/g, (m, x) => (x.includes("$") || !FORMULA.test(x) ? m : `\n$$\n${x}\n$$\n`))
  .replace(/\\\(([\s\S]*?)\\\)/g, (m, x) => (x.includes("$") ? m : `$${x}$`))
  .replace(/^(\s*>?\s*)\$\$([^\n]+?)\$\$\s*$/gm, "$1$$$$\n$1$2\n$1$$$$");
