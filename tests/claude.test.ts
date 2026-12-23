import { expect, test } from "bun:test";
import { chmodSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
// A stand-in for the `claude` program, so this runs without an account
const dir = mkdtempSync(join(tmpdir(), "openmcat-claude-")), fake = join(dir, "claude");
process.env.OPENMCAT_NO_SEED = "1"; process.env.OPENMCAT_DATA ??= dir;
writeFileSync(fake, `#!/usr/bin/env bun
if (process.argv[2] === "auth") { console.log(JSON.stringify({ loggedIn: true, authMethod: "claude.ai", subscriptionType: "pro" })); process.exit(); }
const p = (o) => console.log(JSON.stringify(o)), inp = JSON.parse(await Bun.stdin.text()), ev = (event) => p({ type: "stream_event", event });
if (process.env.ANTHROPIC_API_KEY) { p({ type: "result", is_error: true, result: "key leaked" }); process.exit(1); }
if (process.argv.includes("--json-schema")) { p({ type: "result", structured_output: { ok: inp.message.content.length } }); process.exit(); }
p({ type: "system", subtype: "init", session_id: "s1" });
ev({ type: "content_block_start", content_block: { type: "text" } }); ev({ type: "content_block_delta", delta: { type: "text_delta", text: "Hi" } });
p({ type: "assistant", message: { content: [{ type: "tool_use", id: "t1", name: "mcp__openmcat__create_quiz", input: { a: 1 } }] } });
p({ type: "user", message: { content: [{ type: "tool_result", tool_use_id: "t1" }] } });
ev({ type: "content_block_start", content_block: { type: "text" } }); ev({ type: "content_block_delta", delta: { type: "text_delta", text: "Done" } });
p({ type: "result", result: "Done" });
`); chmodSync(fake, 0o755); process.env.OPENMCAT_CLAUDE = fake; process.env.ANTHROPIC_API_KEY = "x";
const { claude } = await import("../server/providers/claude.ts");
test("claude: signs in by plan, streams text and tools, and never passes an API key", async () => {
  expect(await claude.status()).toMatchObject({ signedIn: true, plan: "pro" });
  const got: any[] = []; let ext = "";
  await claude.run({ system: "s", text: "q", images: [], mcpUrl: "http://x", model: null, effort: null, extId: null, on: (e: any) => got.push(e), onExt: (s: string) => (ext = s), signal: new AbortController().signal } as any);
  expect(ext).toBe("s1"); expect(got.filter((e) => e.type === "text").map((e) => e.text).join("")).toBe("Hi\n\nDone");
  expect(got.filter((e) => e.type === "tool").map((e) => [e.name, e.status])).toEqual([["create_quiz", "running"], ["", "done"]]);
  expect(await claude.once("p", [], {})).toEqual({ ok: 1 });
});
