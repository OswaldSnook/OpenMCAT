// The textbooks' formulas were converted from MathML. Two habits of that converter stop KaTeX.
export const tex = (s: string) => !s.includes("\\") ? s : s
  .replace(/\\\\(\s*)\[(?!\s*-?[\d.]+\s*(?:em|ex|pt|mu|cm|mm|in|pc|px)\s*\])/g, "\\\\$1{}[") // "\\ [NO]" is a new line, then a concentration
  .replace(/\\overset\{\^\}\{(\w)\}/g, "\\hat{$1}");
