// Install buttons: nothing real is downloaded or installed here
import { afterAll, afterEach, beforeEach, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { strToU8, zipSync } from "fflate";
process.env.OPENMCAT_NO_SEED = "1"; process.env.OPENMCAT_DATA ??= mkdtempSync(join(tmpdir(), "omc-setup-"));
const T = await import("../server/setup.ts"), { subscribe } = await import("../server/bus.ts");
const keep = { fetch: globalThis.fetch, HOME: process.env.HOME, PATH: process.env.PATH, APPS: process.env.OPENMCAT_APPS, KEY: process.env.OPENAI_API_KEY };
let home = "", steps: string[] = []; const tell = (s: string) => { steps.push(s); };
beforeEach(() => { home = mkdtempSync(join(tmpdir(), "omc-home-")); mkdirSync(join(home, "apps")); steps = []; process.env.HOME = home; process.env.OPENMCAT_APPS = join(home, "apps"); process.env.PATH = `${home}/.local/bin:/usr/bin:/bin`; });
const back = () => { globalThis.fetch = keep.fetch; for (const [k, v] of [["HOME", keep.HOME], ["PATH", keep.PATH], ["OPENMCAT_APPS", keep.APPS], ["OPENAI_API_KEY", keep.KEY]] as const) v == null ? delete process.env[k] : (process.env[k] = v); };
afterEach(() => { back(); rmSync(home, { recursive: true, force: true }); }); afterAll(back);
const serve = (body: any, o: { status?: number; url?: string } = {}) => { globalThis.fetch = (async () => { const r = new Response(body, { status: o.status ?? 200 }); if (o.url) Object.defineProperty(r, "url", { value: o.url }); return r; }) as any; };
// A test must never touch the real home folder
const REAL = join(keep.HOME!, "Library/Application Support/Anki2"), had = existsSync(REAL); afterAll(() => { expect(existsSync(REAL)).toBe(had); });
const until = async (f: () => any) => { for (let i = 0; i < 400; i++) { if (f()) return; await Bun.sleep(5); } throw new Error("Waited too long"); };
const TOOL = `#!/bin/sh\nmkdir -p "$HOME/.local/bin"\nprintf '#!/bin/sh\\necho 1.0' > "$HOME/.local/bin/codex"\nchmod +x "$HOME/.local/bin/codex"\nenv > "$HOME/env"\n`;
const fakeAnki = () => { const c = join(home, "apps/Anki.app/Contents"); mkdirSync(c, { recursive: true }); writeFileSync(join(c, "Info.plist"), `<?xml version="1.0"?><plist version="1.0"><dict><key>CFBundleShortVersionString</key><string>26.11</string></dict></plist>`); };
const addon = () => join(home, "Library/Application Support/Anki2/addons21/2055492159");

test("the maker's installer runs without questions and never sees an API key", async () => {
  process.env.OPENAI_API_KEY = "test-value"; serve(TOOL, { url: "https://releases.openai.com/codex/install.sh" }); await T.installTool("codex", tell);
  const env = readFileSync(join(home, "env"), "utf8"); expect(env).toContain("CODEX_NON_INTERACTIVE=1"); expect(env).not.toContain("OPENAI_API_KEY");
});
test("an installer from another address, or a web page in its place, never runs", async () => {
  serve(TOOL, { url: "https://evil.example/install.sh" }); await expect(T.installTool("codex", tell)).rejects.toThrow("did not come from OpenAI");
  serve(TOOL, { url: "https://openai.com.evil.example/x" }); await expect(T.installTool("codex", tell)).rejects.toThrow("did not come from OpenAI");
  serve(TOOL, { url: "http://releases.openai.com/x" }); await expect(T.installTool("codex", tell)).rejects.toThrow("did not come from OpenAI");
  serve("<html>Sorry</html>"); await expect(T.installTool("claude", tell)).rejects.toThrow("did not send an installer");
  serve(TOOL, { status: 503 }); await expect(T.installTool("codex", tell)).rejects.toThrow("(503)");
  expect(existsSync(join(home, "env"))).toBe(false);
});
test("a failed install says why in plain words", async () => {
  serve("#!/bin/bash\necho '\x1b[31mNot available in your region\x1b[0m' >&2\nexit 1\n"); await expect(T.installTool("claude", tell)).rejects.toThrow("Claude Code could not be installed. Its installer said: Not available in your region");
  globalThis.fetch = (async () => { throw new TypeError("offline"); }) as any; await expect(T.installTool("codex", tell)).rejects.toThrow("Check your internet connection");
});
test("downloads report progress and the checksum of what was saved", async () => {
  const f = join(home, "file"), seen: number[] = [], sum = await T.save(new Response("hello", { headers: { "content-length": "5" } }), f, "GitHub", (n) => seen.push(n));
  expect(readFileSync(f, "utf8")).toBe("hello"); expect(sum).toBe(new Bun.CryptoHasher("sha256").update("hello").digest("hex")); expect(seen.at(-1)).toBe(99);
  const cut = new Response(new ReadableStream({ start(c) { c.enqueue(new Uint8Array(3)); }, pull(c) { c.error(new Error("reset")); } })); await expect(T.save(cut, f, "GitHub", () => {})).rejects.toThrow("The connection to GitHub was lost");
});
test("a download that never ends, or an add-on that unpacks to something huge, is refused", async () => {
  await expect(T.save(new Response("x".repeat(100)), join(home, "f"), "GitHub", () => {}, 50)).rejects.toThrow("lost");
  fakeAnki(); serve(zipSync({ "__init__.py": strToU8("ok"), "big.bin": new Uint8Array(60e6) })); await expect(T.installAddon(tell)).rejects.toThrow("did not send the add-on"); expect(existsSync(addon())).toBe(false);
});
test("free space is read from the Mac, and too little is refused", async () => {
  await T.room(1); await expect(T.room(1e18)).rejects.toThrow("Not enough free space");
});
test("AnkiConnect lands where Anki looks for it, and nowhere else", async () => {
  fakeAnki(); expect(T.setupStatus()).toMatchObject({ ankiApp: true, anki: { installed: false } });
  serve(zipSync({ "__init__.py": strToU8("ok"), "web/x.py": strToU8("x"), "../../../escaped.py": strToU8("bad") }), { url: "https://ankiweb.net/svc/x?t=17&minpt=15&maxpt=260800&bidx=2" }); await T.installAddon(tell);
  expect(readFileSync(join(addon(), "__init__.py"), "utf8")).toBe("ok"); expect(existsSync(join(addon(), "web/x.py"))).toBe(true);
  expect(JSON.parse(readFileSync(join(addon(), "meta.json"), "utf8"))).toMatchObject({ name: "AnkiConnect", mod: 17, max_point_version: 260800 });
  const all = [...new Bun.Glob("**/*").scanSync({ cwd: home, dot: true })]; expect(all.filter((f) => /escaped|\.openmcat-/.test(f))).toEqual([]);
  expect(T.setupStatus().anki).toMatchObject({ installed: true });
});
test("an AnkiConnect the student already has is left alone", async () => {
  fakeAnki(); mkdirSync(addon(), { recursive: true }); writeFileSync(join(addon(), "__init__.py"), "mine"); serve(zipSync({ "__init__.py": strToU8("new") })); await T.installAddon(tell);
  expect(readFileSync(join(addon(), "__init__.py"), "utf8")).toBe("mine"); expect(T.point("26.11")).toBe(261100); expect(T.point("25.09.2")).toBe(250902); expect(T.point("2.1.66")).toBe(66);
});
test("a second click does not start a second install, and a failure can be tried again", async () => {
  let runs = 0, fail: any; const said: any[] = [], off = subscribe((e: any) => e.type === "setup" && e.say && said.push(e)), work: any = { anki: () => { runs++; return new Promise((ok, no) => (fail = runs === 1 ? no : ok)); } };
  try {
    T.install("anki", work); T.install("anki", work); expect(runs).toBe(1); expect(T.setupStatus().anki).toMatchObject({ busy: true });
    fail(new Error("No room.")); await until(() => said.length === 1); expect(said[0]).toMatchObject({ say: "No room.", bad: true }); expect(T.setupStatus().anki).toMatchObject({ busy: false, error: "No room." });
    T.install("anki", work); expect(runs).toBe(2); expect(T.setupStatus().anki).toMatchObject({ busy: true, error: null }); fail(); await until(() => said.length === 2); expect(T.setupStatus().anki).toMatchObject({ busy: false, error: null });
  } finally { off(); }
  expect(() => T.install("constructor")).toThrow("Not found"); expect(() => T.install("rm")).toThrow("Not found");
});
