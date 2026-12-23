// All test files share one database, so each test starts from an empty one
import { rmSync } from "node:fs";
export async function reset() {
  const { DATA, db } = await import("../server/db.ts"), M = await import("../server/mistakes.ts");
  db.transaction(() => { for (const t of ["messages", "chats", "reviews", "attempts", "quizzes", "mistakes", "notes", "cards", "decks", "questions", "passages", "visuals", "plan", "plan_done", "confidence", "scores", "focus", "sections", "anki_skip", "meta"]) db.run(`DELETE FROM ${t}`); })();
  rmSync(M.bookPath(), { force: true }); rmSync(`${DATA}/backups`, { recursive: true, force: true });
}
