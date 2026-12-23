import { beforeEach, expect, test } from "bun:test";
import { chmodSync, copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
// A stand-in for the `codex` program, so this runs without an account
const dir = mkdtempSync(join(tmpdir(), "openmcat-codex-")), bin = join(dir, "codex");
process.env.OPENMCAT_NO_SEED = "1"; process.env.OPENMCAT_DATA ??= dir;
copyFileSync(join(import.meta.dir, "fake-codex.ts"), bin); chmodSync(bin, 0o755); process.env.FAKE_CODEX = dir; process.env.PATH = `${dir}:${process.env.PATH}`;
const C = await import("../server/chat.ts"), { chatgpt, stopCodex } = await import("../server/providers/codex.ts"), { patience } = await import("../server/providers/types.ts"), { subscribe } = await import("../server/bus.ts"), { reset } = await import("./reset.ts");
const mode = async (m: string) => { stopCodex(); writeFileSync(join(dir, "mode"), m); await Bun.sleep(80); };
const send = (text: string, chatId?: string) => C.sendMessage({ chatId, text, provider: "chatgpt" }, () => "http://127.0.0.1:1/mcp").chat;
const until = async (f: () => any, ms = 9000) => { for (const end = Date.now() + ms; Date.now() < end; await Bun.sleep(5)) { const v = f(); if (v) return v; } throw new Error("took too long"); };
const done = (id: string) => until(() => !C.isRunning(id)), last = (id: string) => { const m = C.getChat(id).messages; return m[m.length - 1].parts as any[]; }, prompts = () => readFileSync(join(dir, "prompts"), "utf8").trim().split("\n").map((l) => JSON.parse(l));
beforeEach(async () => { await reset(); await mode(""); rmSync(join(dir, "prompts"), { force: true }); });

test("chatgpt: answers stream, two chats at once stay apart, and odd output is ignored", async () => {
  const seen: Record<string, string> = {}, off = subscribe((e) => { if (e.event === "text") { expect(e.n).toBe(0); expect(e.at).toBe((seen[e.chat] ?? "").length); seen[e.chat] = (seen[e.chat] ?? "") + e.text; } });
  const a = send("long"), b = send("noise"); expect(() => send("again", a)).toThrow("Wait for the current answer"); await Promise.all([done(a), done(b)]); off();
  expect(last(b)).toEqual([{ type: "text", text: "You said noise" }]); expect(last(a)[0].text).toStartWith("word0 word1 "); expect(last(a)[0].text).toEndWith("word2999 You said long"); expect(seen[a]).toBe(last(a)[0].text);
});
test("chatgpt: a crash keeps what was written, and the next message carries on with the whole conversation", async () => {
  const id = send("crash"); await done(id); expect(last(id)).toEqual([{ type: "text", text: "Half an ans" }, { type: "error", text: "The ChatGPT connection closed. Try again." }]);
  send("hello", id); await done(id); expect(last(id)).toEqual([{ type: "text", text: "You said hello" }]);
  const p = prompts().pop(); expect(p.text).toContain("Half an ans"); expect(p.text).toContain("Student: crash");
});
test("chatgpt: stopping works, also when ChatGPT does not confirm it, and limits read clearly", async () => {
  const id = send("wait"); await until(() => last(id)[0]?.text); C.stopChat(id); await done(id); expect(last(id).pop()).toEqual({ type: "error", text: "Stopped." });
  const early = send("wait"); C.stopChat(early); await done(early); expect(last(early).pop()).toEqual({ type: "error", text: "Stopped." });
  const gone = send("wait"); await until(() => last(gone)[0]?.text); C.deleteChat(gone); await done(gone); expect(C.getChat(gone)).toBeNull();
  const l = send("limit"); await done(l); expect(last(l)).toEqual([{ type: "error", text: "You have reached your limit." }]);
  const e = send("empty"); await done(e); expect(last(e)).toEqual([{ type: "error", text: "No answer came back. Try again." }]);
  patience.stop = 200; const s = send("stubborn"); await until(() => last(s)[0]?.text); C.stopChat(s); await done(s); patience.stop = 5000; expect(last(s).pop()).toEqual({ type: "error", text: "Stopped." });
}, 15000);
test("chatgpt: a program that starts but never answers gives an error instead of waiting for ever", async () => {
  await mode("dies"); expect((await chatgpt.status()).error).toContain("closed");
  await mode("silent"); patience.stop = 200; const id = send("hello"); await Bun.sleep(50); C.stopChat(id); await done(id); patience.stop = 5000; expect(last(id)).toEqual([{ type: "error", text: "Stopped." }]);
  await mode("silent"); patience.start = 300; const s = await chatgpt.status(); patience.start = 30000; expect(s.signedIn).toBe(false); expect(s.error).toContain("did not start");
  await mode(""); expect(await chatgpt.status()).toMatchObject({ signedIn: true, plan: "plus", error: null });
}, 15000);
