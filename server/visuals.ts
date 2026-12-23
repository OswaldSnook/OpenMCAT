import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, basename } from "node:path";
import { DATA, ROOT, VIDEOS, db, now, uid } from "./db.ts";
import { emit } from "./bus.ts";
import { cleanEnv, which } from "./providers/types.ts";

// The app keeps Manim next to the user's data, because its own folder must not change after signing
const LIB = join(ROOT, "python"), VENV = [join(DATA, "python/.venv"), join(ROOT, "python/.venv")].find((d) => existsSync(join(d, "bin/python"))) ?? join(DATA, "python/.venv");
const PY = join(VENV, "bin/python"), SCENES = join(ROOT, "python/scenes"), WORK = join(DATA, "render");
mkdirSync(WORK, { recursive: true });
const HALF = join(VENV, "installing"), WHEELS = join(LIB, "wheels"); // HALF is there until an install has finished, so one cut off by quitting starts over
export const manimReady = () => existsSync(PY) && !existsSync(HALF) && !setup;
let setup: Promise<void> | null = null, setupProc: Bun.Subprocess | null = null;
export const stopManimSetup = () => setupProc?.kill();
export async function setupManim() {
  if (manimReady()) return { ready: true };
  const uv = [join(ROOT, "bin/uv"), which("uv")].find((x) => x && existsSync(x)); if (!uv) throw new Error("Animations need uv. Install it from docs.astral.sh/uv, then try again.");
  // The app brings the two parts that have no ready-made Mac version. The rest is an exact list with checksums, so a new release somewhere cannot break or change the install.
  const own = existsSync(WHEELS) && readdirSync(WHEELS).some((f) => /^pycairo-.*\.whl$/.test(f)) ? [["--no-index", "--find-links", WHEELS, "--no-deps", "pycairo", "srt"], ["--require-hashes", "--no-deps", "--only-binary", ":all:", "-r", join(LIB, "manim.lock")]] : [["manim[typst]==0.22.1"]];
  setup ??= (async () => {
    mkdirSync(VENV, { recursive: true }); writeFileSync(HALF, "");
    for (const args of [["venv", "--python", "3.13", "--allow-existing", VENV], ...own.map((x) => ["pip", "install", "--python", PY, ...x])]) {
      const p = Bun.spawn([uv, ...args], { env: cleanEnv(), stdout: "ignore", stderr: "pipe" }); setupProc = p; const err = await new Response(p.stderr).text();
      if (await p.exited) {
        rmSync(join(DATA, "python"), { recursive: true, force: true }); console.error(err.trim().slice(-3000));
        throw new Error(/dns error|tcp connect|connection|timed out|error sending request|Failed to (fetch|download)/i.test(err) ? "The download was cut off. Check your internet connection, then try again." : "Manim could not be installed on this Mac. The built-in animations still work.");
      }
    }
    const p = Bun.spawn([PY, "-c", "import manim"], { env: cleanEnv(), stdout: "ignore", stderr: "pipe" }), err = await new Response(p.stderr).text();
    if (await p.exited) { console.error(err.trim().slice(-3000)); throw new Error("Manim was installed but does not start. Try again."); }
    rmSync(HALF, { force: true });
  })().finally(() => { setup = null; setupProc = null; });
  await setup; emit({ type: "state" }); return { ready: true };
}

export const listVisuals = () => (db.query("SELECT * FROM visuals ORDER BY created DESC").all() as any[]).map(row);
const row = (r: any) => (r ? { ...r, spec: JSON.parse(r.spec || "{}") } : null);
export const getVisual = (id: string) => row(db.query("SELECT * FROM visuals WHERE id=?").get(id));

export function addInteractive(title: string, model: string, params: any, chat: string | null) {
  const id = uid();
  db.query("INSERT INTO visuals VALUES(?,?,'interactive',?,'ready',NULL,NULL,?,?)").run(id, title, JSON.stringify({ model, params: params ?? {} }), chat, now());
  return id;
}

// ---------- Manim ----------
const BLOCKED = /\b(?:import\s+(?!manim\b|numpy\b|math\b)\w+|from\s+(?!manim\b|numpy\b|math\b|omc\b)\w+(?=\s+import)|(?:exec|eval|open|compile|globals|getattr|setattr|input|breakpoint|vars|locals)\s*\()|__\w+__/;
export function checkCode(code: string): string | null {
  const src = code.replace(/#.*$/gm, ""), m = src.match(BLOCKED);
  for (const [, list] of src.matchAll(/(?:^|[;:])[ \t]*import[ \t]+([^\n;]+)/gm)) for (const x of list.split(",")) if (!/^(manim|numpy|math)$/.test(x.trim().split(/\s|\./)[0])) return `Not allowed in a scene: "import ${x.trim()}". Import only manim, numpy, math and omc.`;
  if (m) return `Not allowed in a scene: "${m[0].trim()}". Import only manim, numpy, math and omc.`;
  if (!/class\s+\w+\s*\(\s*\w*Scene\s*\)/.test(code)) return "Define one class that extends Scene (or StudyScene from omc).";
  return null;
}
// Model-written Python runs with no network, cannot start or talk to other programs, and can write only to its own render folder
const real = (p: string) => { try { return realpathSync(p); } catch { return p; } };
const profile = (dir: string) => `(version 1)(allow default)(deny network*)(deny file-write*)(deny mach-lookup)(deny appleevent-send)(deny signal)(allow signal (target self))(deny process-exec*)
(allow process-exec* (literal "${PY}") (literal "${real(PY)}"))
(allow mach-lookup (global-name "com.apple.fonts") (global-name "com.apple.FontObjectsServer") (global-name "com.apple.system.logger") (global-name "com.apple.system.notification_center") (global-name "com.apple.system.opendirectoryd.libinfo"))
(allow file-write* (subpath "${dir}") (subpath "/dev"))
(deny file-read* (subpath "/Users") (subpath "/Volumes") (subpath "${homedir()}"))
(allow file-read* (subpath "${LIB}") (subpath "${VENV}") (subpath "${dir}") (subpath "${homedir()}/.local/share/uv") (subpath "${homedir()}/Library/Fonts"))
(allow file-read-metadata)`;

const queue: { id: string; code: string }[] = []; let active = 0;
export function renderManim(title: string, code: string, chat: string | null) {
  const bad = checkCode(code); if (bad) throw new Error(bad);
  if (process.platform !== "darwin") throw new Error("Animations written by the AI need the macOS sandbox. Use show_interactive instead.");
  if (!manimReady()) throw new Error("Animations are not set up. The student can turn them on in Settings. Use draw_diagram or show_interactive instead.");
  const id = uid();
  db.query("INSERT INTO visuals VALUES(?,?,'manim',?,'rendering',NULL,NULL,?,?)").run(id, title, JSON.stringify({ code }), chat, now());
  queue.push({ id, code }); pump();
  return id;
}
const waiting = new Map<string, ((v: any) => void)[]>();
export const waitFor = (id: string) => { const v = getVisual(id); return v?.status !== "rendering" ? Promise.resolve(v) : new Promise<any>((r) => waiting.set(id, [...(waiting.get(id) ?? []), r])); };

async function pump() {
  if (active >= 2 || !queue.length) return;
  active++;
  const { id, code } = queue.shift()!;
  const r = await run(id, code).catch((e) => ({ error: String(e.message ?? e), file: null }));
  db.query("UPDATE visuals SET status=?,file=?,error=? WHERE id=?").run(r.error ? "failed" : "ready", r.file, r.error, id);
  if (r.file) db.query("UPDATE visuals SET spec=json_set(spec,'$.seconds',?) WHERE id=?").run(seconds(join(VIDEOS, `${id}.mp4`)), id);
  const v = getVisual(id);
  waiting.get(id)?.forEach((f) => f(v)); waiting.delete(id);
  emit({ type: "visual", id, status: v?.status });
  active--; pump();
}

export async function run(id: string, code: string): Promise<{ file: string | null; error: string | null }> {
  const dir = join(WORK, id); mkdirSync(dir, { recursive: true });
  try {
    writeFileSync(join(dir, "scene.py"), code);
    const names = [...code.matchAll(/class\s+(\w+)\s*\(\s*\w*Scene\s*\)/g)].map((m) => m[1]), scene = names[names.length - 1];
    const args = [PY, "-m", "manim", "render", "-r", "1280,720", "--fps", "30", "--disable_caching", "--progress_bar", "none", "--media_dir", join(dir, "m"), "-o", "out", join(dir, "scene.py"), scene];
    const cmd = process.platform === "darwin" ? ["/usr/bin/sandbox-exec", "-p", profile(dir), ...args] : args;
    const p = Bun.spawn(cmd, { cwd: dir, env: { PATH: "/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin", HOME: dir, TMPDIR: dir, PYTHONPATH: LIB, PYTHONWARNINGS: "ignore", PYTHONDONTWRITEBYTECODE: "1", COLUMNS: "200" }, stdout: "pipe", stderr: "pipe" });
    const kill = setTimeout(() => p.kill(9), 150000);
    const [out, err, status] = await Promise.all([new Response(p.stdout).text(), new Response(p.stderr).text(), p.exited]);
    clearTimeout(kill);
    const found = find(join(dir, "m"), "out.mp4");
    if (status || !found) {
      const text = `${out}\n${err}`.replace(/\x1b\[[0-9;]*m/g, "").replace(/[│╭╮╰╯─]/g, " ");
      const last = text.split("\n").map((l) => l.trim()).filter((l) => /(Error|Exception)\b/.test(l)).pop();
      return { file: null, error: status === 137 ? "The render took longer than 150 seconds and was stopped." : (last ?? text.trim().slice(-400)) || "The render failed." };
    }
    renameSync(found, join(VIDEOS, `${id}.mp4`));
    return { file: `/videos/${id}.mp4`, error: null };
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
// Length from the MP4 movie header (version 0: time scale, then duration)
export function seconds(file: string): number | null {
  const b = readFileSync(file), i = b.lastIndexOf("mvhd"); if (i < 0) return null;
  return b[i + 4] === 0 ? Math.round(b.readUInt32BE(i + 20) / b.readUInt32BE(i + 16)) : Math.round(Number(b.readBigUInt64BE(i + 28)) / b.readUInt32BE(i + 24));
}
function find(d: string, name: string): string | null {
  if (!existsSync(d)) return null;
  for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) { const r = find(p, name); if (r) return r; } else if (e.name === name) return p; }
  return null;
}

// Built-in animations: python/scenes/*.py, first line "# title | category | description"
export function gallery() {
  return readdirSync(SCENES).filter((f) => f.endsWith(".py")).sort().map((f) => {
    const [title, category, about] = readFileSync(join(SCENES, f), "utf8").split("\n", 1)[0].replace(/^#\s*/, "").split("|").map((s) => s.trim());
    const id = `builtin-${basename(f, ".py")}`, file = existsSync(join(VIDEOS, `${id}.mp4`)) ? `/videos/${id}.mp4` : null;
    return { id, title, category, about, file };
  });
}
export const sceneCode = (id: string) => readFileSync(join(SCENES, `${id.replace(/^builtin-/, "").replace(/[^\w-]/g, "")}.py`), "utf8");
export function recoverRenders() { db.run("UPDATE visuals SET status='failed', error='OpenMCAT closed before this finished.' WHERE status='rendering'"); rmSync(WORK, { recursive: true, force: true }); mkdirSync(WORK, { recursive: true }); }
