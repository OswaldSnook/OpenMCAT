// Six colors make a theme; the stylesheet mixes everything else from them.
// "Chamber" follows OpenChamber's default palette (MIT, Copyright 2025 Bohdan Triapitsyn). Nord, Gruvbox, Tokyo Night, Rosé Pine and Catppuccin follow the open palettes of the same names.
type Six = [bg: string, side: string, tile: string, ink: string, dim: string, acc: string];
export const THEMES: { id: string; name: string; light: Six; dark: Six }[] = [
  { id: "chamber", name: "Chamber", light: ["#fdfcfa", "#f7f6f4", "#f3f2f0", "#262521", "#65655c", "#a94a13"], dark: ["#120f0e", "#0e0c0b", "#1b1918", "#ebe7dc", "#9a978d", "#da7c47"] },
  { id: "graphite", name: "Graphite", light: ["#fcfcfc", "#f5f5f5", "#f1f1f1", "#1f2023", "#606168", "#1b66c0"], dark: ["#111112", "#0b0b0c", "#1b1b1d", "#ebebec", "#9b9ba3", "#66aef5"] },
  { id: "ocean", name: "Ocean", light: ["#f9fcfe", "#f0f5f9", "#eaf1f6", "#1b2630", "#556370", "#0f6489"], dark: ["#0e151b", "#0a1015", "#172129", "#e6edf2", "#8fa0ae", "#62b8de"] },
  { id: "forest", name: "Forest", light: ["#fafdfa", "#f1f6f1", "#ebf2ec", "#1d2620", "#58675d", "#1f6a45"], dark: ["#101612", "#0b100d", "#19221c", "#e7eee9", "#93a399", "#6cc496"] },
  { id: "nord", name: "Nord", light: ["#fafbfc", "#eceff4", "#e9edf3", "#2e3440", "#555f73", "#3b6591"], dark: ["#2e3440", "#292e39", "#3b4252", "#eceff4", "#b0b9ca", "#88c0d0"] },
  { id: "gruvbox", name: "Gruvbox", light: ["#fbf1c7", "#f2e5bc", "#efe0b1", "#3c3836", "#665c54", "#9a3f06"], dark: ["#282828", "#1d2021", "#32302f", "#ebdbb2", "#afa08b", "#fe8019"] },
  { id: "tokyo", name: "Tokyo Night", light: ["#f0f1f6", "#e4e5ec", "#e6e7ee", "#343b58", "#545973", "#2959aa"], dark: ["#1a1b26", "#16161e", "#232537", "#c8d1f5", "#8e96bd", "#7aa2f7"] },
  { id: "rose", name: "Rosé Pine", light: ["#fffaf3", "#faf4ed", "#f4ece3", "#464261", "#67637f", "#286983"], dark: ["#191724", "#13111c", "#242138", "#e0def4", "#9792b2", "#ebbcba"] },
  { id: "catppuccin", name: "Catppuccin", light: ["#f7f8fb", "#eff1f5", "#e9ecf2", "#44475f", "#5a5d76", "#7a35d8"], dark: ["#1e1e2e", "#181825", "#2a2b3d", "#cdd6f4", "#a6adc8", "#cba6f7"] },
];
const lum = (h: string) => { const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
export const themeOf = (id?: string | null) => THEMES.find((t) => t.id === id) ?? THEMES[0];
export const vars = (t: Six) => ({ "--bg": t[0], "--frame": t[1], "--raise": t[2], "--ink": t[3], "--dim": t[4], "--acc": t[5], "--acc-ink": contrast(t[5], "#000000") > contrast(t[5], "#ffffff") ? "#000" : "#fff" });
export function paint(mode: string | null | undefined, look: string | null | undefined) {
  const dark = (mode || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")) === "dark", t = themeOf(look), six = dark ? t.dark : t.light, root = document.documentElement;
  root.dataset.theme = dark ? "dark" : "light"; for (const [k, v] of Object.entries(vars(six))) root.style.setProperty(k, v);
  localStorage.setItem("look", JSON.stringify([mode ?? "", look ?? ""])); return { dark, bg: six[0], side: six[1] };
}
// Paint before the first frame with what was used last time
try { paint(...(JSON.parse(localStorage.getItem("look") ?? '["",""]') as [string, string])); } catch { paint("", ""); }
