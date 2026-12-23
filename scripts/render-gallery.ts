// Renders the built-in animations that do not exist yet. Pass scene names to re-render only those.
import { existsSync, renameSync } from "node:fs";
import { join } from "node:path";
import { cpus } from "node:os";
import { VIDEOS } from "../server/db.ts";
import { gallery, run, sceneCode } from "../server/visuals.ts";
const names = process.argv.slice(2);
const todo = gallery().filter((g) => (names.length ? names.includes(g.id.replace("builtin-", "")) : !g.file));
let bad = 0;
const work = async () => { for (let g; (g = todo.shift()); ) { const t = Date.now(), r = await run(`tmp-${g.id}`, sceneCode(g.id)); if (r.error) { bad++; console.log(`  ${g.title}: FAILED ${r.error}`); } else { renameSync(join(VIDEOS, `tmp-${g.id}.mp4`), join(VIDEOS, `${g.id}.mp4`)); console.log(`  ${g.title}: ${((Date.now() - t) / 1000).toFixed(0)}s`); } } };
await Promise.all(Array.from({ length: Math.max(1, Math.min(4, Math.floor(cpus().length / 3))) }, work));
process.exit(bad ? 1 : 0);
