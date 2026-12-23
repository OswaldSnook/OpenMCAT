// One-click installs of the free programs OpenMCAT works with. Each comes from its own maker, and only starts when the student clicks.
// The tutor cannot reach any of this.
import { createHash } from "node:crypto";
import { accessSync, constants, existsSync, mkdirSync, mkdtempSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join, resolve, sep } from "node:path";
import { unzipSync } from "fflate";
import { emit } from "./bus.ts";
import { cleanEnv, which } from "./providers/types.ts";
import { manimReady, setupManim, stopManimSetup } from "./visuals.ts";

export type Item = "codex" | "claude" | "anki" | "animations";
type Job = { busy: boolean; step: string; pct: number | null; error: string | null };
const home = () => process.env.HOME || homedir(); // Read each time, so tests can point it at an empty folder
type Tell = (step: string, pct?: number | null) => void;
const jobs = new Map<Item, Job>(), GB = 1e9;
const running = new Set<Bun.Subprocess>(), mounts = new Set<string>(), temps = new Set<string>(); // What to clear away if the app quits halfway

// ---------- what is here already ----------
const ADDON = "2055492159", ANKI_TEAM = "ZL66D3NMZM"; // Anki Software LLC
const appFolders = () => (process.env.OPENMCAT_APPS ? [process.env.OPENMCAT_APPS] : ["/Applications", join(home(), "Applications")]);
export const ankiApp = () => appFolders().map((d) => join(d, "Anki.app")).find((p) => existsSync(p)) ?? null;
const addons = () => join(home(), "Library/Application Support/Anki2/addons21"), hasAddon = () => existsSync(join(addons(), ADDON, "__init__.py"));
const here: Record<Item, () => boolean> = { codex: () => !!which("codex"), claude: () => !!(process.env.OPENMCAT_CLAUDE ?? which("claude")), anki: () => !!ankiApp() && hasAddon(), animations: () => manimReady() };
export const setupStatus = () => ({ ...(Object.fromEntries((Object.keys(here) as Item[]).map((k) => [k, { installed: here[k](), busy: false, step: "", pct: null, error: null, ...jobs.get(k) }])) as Record<Item, Job & { installed: boolean }>), ankiApp: !!ankiApp() });

// ---------- downloads ----------
const host = (u: string) => new URL(u).hostname;
async function get(url: string, from: RegExp, who: string): Promise<Response> {
  let r: Response;
  try { r = await fetch(url, { headers: { "user-agent": "OpenMCAT" }, signal: AbortSignal.timeout(20 * 60000) }); }
  catch { throw new Error(`Could not reach ${who}. Check your internet connection, then try again.`); }
  if (!r.ok) throw new Error(`${who} did not send the download (${r.status}). Try again later.`);
  if (r.url && (!r.url.startsWith("https://") || !from.test(host(r.url)))) throw new Error(`The download did not come from ${who}, so it was not used.`);
  return r;
}
// Saves to disk while adding up the checksum. A connection that goes quiet for a minute counts as lost.
export async function save(r: Response, path: string, who: string, onPct: (n: number) => void, most = GB): Promise<string> {
  const total = Number(r.headers.get("content-length")) || 0, sum = createHash("sha256"), out = Bun.file(path).writer(), src = r.body!.getReader(); let n = 0;
  try {
    for (;;) {
      let t: Timer; const { done, value } = await Promise.race([src.read(), new Promise<never>((_, no) => { t = setTimeout(() => no(new Error("quiet")), 60000); })]).finally(() => clearTimeout(t));
      if (done) break;
      if ((n += value.length) > most) throw new Error("too big"); // Never fill the disk
      sum.update(value); out.write(value); await out.flush(); if (total) onPct(Math.min(99, Math.floor((n / total) * 100)));
    }
  } catch { src.cancel().catch(() => {}); throw new Error(`The connection to ${who} was lost. Try again.`); } finally { await out.end(); }
  return sum.digest("hex");
}
const tidy = (s: string) => s.replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, "").split("\n").map((l) => l.trim()).filter(Boolean);
// In a group of its own, so stopping it also stops whatever it started, and it can never wait for typing in a terminal
async function run(cmd: string[], env = cleanEnv(), ms = 60000): Promise<{ ok: boolean; out: string; last: string }> {
  const p = Bun.spawn(cmd, { env, cwd: tmpdir(), stdin: "ignore", stdout: "pipe", stderr: "pipe", detached: true }); running.add(p);
  const t = setTimeout(() => stop(p), ms), [out, err] = await Promise.all([new Response(p.stdout).text(), new Response(p.stderr).text()]), code = await p.exited;
  clearTimeout(t); running.delete(p);
  return { ok: code === 0, out, last: (tidy(err).at(-1) ?? tidy(out).at(-1) ?? "").slice(0, 300) };
}
// Asked of macOS itself: Bun's own reading of free space is wrong on Intel Macs
export async function room(need: number) {
  const free = Number((await run(["/bin/df", "-Pk", home()])).out.trim().split("\n").at(-1)?.split(/\s+/)[3]) * 1024;
  if (free < need) throw new Error(`Not enough free space on this Mac. This needs about ${need / GB} GB.`); // An unreadable answer does not stop the install
}
const stop = (p: Bun.Subprocess) => { try { process.kill(-p.pid, "SIGTERM"); } catch { p.kill(); } };
const temp = (at: string) => { const d = mkdtempSync(at); temps.add(d); return d; }, drop = (d: string) => { rmSync(d, { recursive: true, force: true }); temps.delete(d); };
const scratch = async <T>(f: (dir: string) => Promise<T>) => { const dir = temp(join(tmpdir(), "openmcat-setup-")); try { return await f(dir); } finally { drop(dir); } };

// ---------- Codex and Claude Code ----------
// Both makers publish an installer that checks its own download and needs no password. It is read in full before it starts, so a dropped connection cannot run half of it.
const TOOLS = {
  codex: { name: "Codex", who: "OpenAI", url: "https://chatgpt.com/codex/install.sh", from: /(^|\.)(openai|chatgpt)\.com$/, shell: "/bin/sh", env: { CODEX_NON_INTERACTIVE: "1" } as Record<string, string> },
  claude: { name: "Claude Code", who: "Anthropic", url: "https://claude.ai/install.sh", from: /(^|\.)(claude\.ai|claude\.com|anthropic\.com)$/, shell: "/bin/bash", env: {} as Record<string, string> },
};
export async function installTool(id: "codex" | "claude", tell: Tell) {
  const t = TOOLS[id]; await room(1.5 * GB); tell(`Downloading ${t.name}`);
  const text = await (await get(t.url, t.from, t.who)).text();
  if (!/^#!\/bin\/(ba)?sh\b/.test(text) || text.length > 1e6) throw new Error(`${t.who} did not send an installer. Try again later.`);
  await scratch(async (dir) => {
    const f = join(dir, "install.sh"); writeFileSync(f, text, { mode: 0o600 });
    const r = await run([t.shell, f], { ...cleanEnv(), ...t.env }, 20 * 60000);
    if (!r.ok) throw new Error(`${t.name} could not be installed.${r.last ? ` Its installer said: ${r.last}` : " Check your internet connection, then try again."}`);
  });
  tell(`Checking ${t.name}`); const bin = which(id === "codex" ? "codex" : "claude");
  if (!bin || !(await run([bin, "--version"])).ok) throw new Error(`${t.name} was installed but does not start. Try again.`);
}

// ---------- Anki ----------
const signed = async (app: string) => (await run(["/usr/bin/codesign", "--verify", "--deep", "--strict", `-R=anchor apple generic and identifier "net.ankiweb.anki" and certificate leaf[subject.OU] = "${ANKI_TEAM}"`, app], cleanEnv(), 180000)).ok;
const writable = (d: string) => { try { accessSync(d, constants.W_OK); return true; } catch { return false; } };
async function installAnkiApp(tell: Tell) {
  await room(2 * GB); tell("Finding the newest Anki");
  const rel: any = await (await get("https://api.github.com/repos/ankitects/anki/releases/latest", /^api\.github\.com$/, "GitHub")).json().catch(() => null), end = process.arch === "arm64" ? "apple" : "intel";
  const a = rel?.assets?.find((x: any) => new RegExp(`^anki-[\\d.]+-mac-${end}\\.dmg$`).test(x.name)), want = String(a?.digest ?? "").match(/^sha256:([0-9a-f]{64})$/)?.[1];
  if (!a || !want || !String(a.browser_download_url).startsWith("https://github.com/ankitects/anki/")) throw new Error("Anki has no download for this Mac right now. You can get it from apps.ankiweb.net.");
  await scratch(async (dir) => {
    const dmg = join(dir, "anki.dmg"), disk = join(dir, "disk"); tell("Downloading Anki", 0);
    if ((await save(await get(a.browser_download_url, /(^|\.)(github\.com|githubusercontent\.com)$/, "GitHub"), dmg, "GitHub", (n) => tell("Downloading Anki", n))) !== want) throw new Error("The Anki download was damaged on the way, so it was not installed. Try again.");
    tell("Checking Anki"); mkdirSync(disk); mounts.add(disk);
    let stage = "";
    try {
      if (!(await run(["/usr/bin/hdiutil", "attach", "-nobrowse", "-readonly", "-noautoopen", "-mountpoint", disk, dmg], cleanEnv(), 180000)).ok) throw new Error("The Anki download could not be opened. Try again.");
      const from = join(disk, "Anki.app"); if (!(await signed(from))) throw new Error("The download is not signed by Anki's makers, so it was not installed.");
      const folder = appFolders().find((d) => existsSync(d) && writable(d)) ?? appFolders().at(-1)!; mkdirSync(folder, { recursive: true });
      tell("Copying Anki to Applications"); stage = temp(join(folder, ".openmcat-"));
      if (!(await run(["/usr/bin/ditto", from, join(stage, "Anki.app")], cleanEnv(), 300000)).ok || !(await signed(join(stage, "Anki.app")))) throw new Error("Anki could not be copied to Applications. Try again.");
      if (!ankiApp()) renameSync(join(stage, "Anki.app"), join(folder, "Anki.app")); // One step, and never over a copy that is already there
    } finally { if (stage) drop(stage); await run(["/usr/bin/hdiutil", "detach", "-force", disk]); mounts.delete(disk); }
  });
}
// Anki's own number for its version: 26.11 is 261100
export const point = (v: string) => { const [y, m, p] = v.split(".").map((x) => parseInt(x) || 0); return y >= 23 ? y * 10000 + m * 100 + (p ?? 0) : p ?? 0; };
// The same file, folder and details Anki writes when you choose Get Add-ons
export async function installAddon(tell: Tell) {
  tell("Adding AnkiConnect"); const v = (await run(["/usr/bin/plutil", "-extract", "CFBundleShortVersionString", "raw", join(ankiApp()!, "Contents/Info.plist")])).out.trim();
  const r = await get(`https://ankiweb.net/shared/download/${ADDON}?v=2.1&p=${point(v) || 250900}`, /(^|\.)ankiweb\.net$/, "AnkiWeb"), q = new URL(r.url || "https://ankiweb.net").searchParams, num = (k: string) => Number(q.get(k)) || 0;
  let files: Record<string, Uint8Array> = {}, size = 0;
  try { await scratch(async (dir) => { const f = join(dir, "add-on"); await save(r, f, "AnkiWeb", () => {}, 20e6); files = unzipSync(new Uint8Array(await Bun.file(f).arrayBuffer()), { filter: (x) => (size += x.originalSize) < 50e6 }); }); } catch { throw new Error("AnkiWeb did not send the add-on. Try again later."); }
  if (!files["__init__.py"] || size >= 50e6) throw new Error("AnkiWeb did not send the add-on. Try again later.");
  mkdirSync(addons(), { recursive: true }); const stage = temp(join(dirname(addons()), ".openmcat-"));
  try {
    for (const [name, data] of Object.entries(files)) { const p = resolve(stage, name); if (name.endsWith("/") || !p.startsWith(stage + sep)) continue; mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, data); }
    writeFileSync(join(stage, "meta.json"), JSON.stringify({ name: "AnkiConnect", mod: num("t"), min_point_version: num("minpt"), max_point_version: num("maxpt"), branch_index: num("bidx"), disabled: false }));
    const to = join(addons(), ADDON); if (existsSync(to) && !readdirSync(to).length) rmSync(to, { recursive: true });
    if (!existsSync(to)) renameSync(stage, to);
  } finally { drop(stage); }
}
export function openAnki() { const a = ankiApp(); if (!a) throw new Error("Anki is not installed yet."); Bun.spawn(["/usr/bin/open", a]); return {}; }

// ---------- running one ----------
const work: Record<Item, (tell: Tell) => Promise<any>> = {
  codex: (t) => installTool("codex", t), claude: (t) => installTool("claude", t),
  anki: async (t) => { if (!ankiApp()) await installAnkiApp(t); if (!hasAddon()) await installAddon(t); },
  animations: async (t) => { await room(1.5 * GB); t("Downloading Manim"); await setupManim(); },
};
const DONE: Record<Item, string> = { codex: "Codex is installed. Sign in with ChatGPT next.", claude: "Claude Code is installed. Sign in with Claude next.", anki: "Anki is ready. Open it to start syncing.", animations: "Animations are ready." };
// Answers at once. Progress arrives as "setup" events, so the student can leave the page and keep studying.
export function install(id: string, does = work) {
  if (!Object.hasOwn(here, id)) throw Object.assign(new Error("Not found"), { status: 404 });
  const k = id as Item; if (jobs.get(k)?.busy) return setupStatus();
  if (here[k]()) { jobs.delete(k); emit({ type: "setup" }); return setupStatus(); }
  const job: Job = { busy: true, step: "Starting", pct: null, error: null }; jobs.set(k, job); emit({ type: "setup" });
  const tell: Tell = (step, pct = null) => { if (step === job.step && pct === job.pct) return; Object.assign(job, { step, pct }); emit({ type: "setup" }); };
  (async () => does[k](tell))().then(() => { jobs.delete(k); emit({ type: "setup", say: DONE[k] }); }, (e) => { console.error("setup", k, e.message); Object.assign(job, { busy: false, step: "", pct: null, error: e.message || "That did not work. Try again." }); emit({ type: "setup", say: job.error, bad: true }); })
    .finally(() => { emit({ type: k === "animations" ? "state" : "providers" }); });
  return setupStatus();
}
export function stopSetup() {
  stopManimSetup();
  for (const p of running) stop(p);
  for (const m of mounts) Bun.spawnSync(["/usr/bin/hdiutil", "detach", "-force", m], { stdout: "ignore", stderr: "ignore" });
  for (const d of temps) try { rmSync(d, { recursive: true, force: true }); } catch {}
}
