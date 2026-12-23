// Runs the app's own code at past moments, so the demo's schedule, redo queue and streak are worked out for real.
import { mkdirSync, existsSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const dir = process.env.OPENMCAT_DATA;
if (!dir) throw new Error("Set OPENMCAT_DATA to the demo folder.");
const mark = join(dir, ".openmcat-demo");
// Only ever clears a folder this script made
if (existsSync(dir) && readdirSync(dir).length && !existsSync(mark)) throw new Error(`${dir} has files that are not from the demo. Nothing was changed.`);
rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true }); writeFileSync(mark, "Made-up study history for demos. Safe to delete.\n");
export const REAL = Date.now(), Real = Date;
export const clock = { t: REAL };
globalThis.Date = class extends Real { constructor(...a: any[]) { super(...((a.length ? a : [clock.t]) as [any])); } static now() { return clock.t; } } as any;
export const rand = (() => { let s = 20261222; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })();
Math.random = rand;
