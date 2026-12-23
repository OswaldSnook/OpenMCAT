// Install buttons for the free programs OpenMCAT works with, shared by the introduction, Settings and the Anki panel
import { type ReactNode } from "react";
import { Check } from "lucide-react";
import { api, attempt, useApi } from "./api";
import { Btn } from "./ui";

export type SetupId = "codex" | "claude" | "anki" | "animations";
type Job = { installed: boolean; busy: boolean; step: string; pct: number | null; error: string | null };
export const INFO: Record<SetupId, { name: string; about: string; site: string }> = {
  codex: { name: "Codex", about: "Needs Codex, a free program from OpenAI. About 180 MB.", site: "https://developers.openai.com/codex/cli" },
  claude: { name: "Claude Code", about: "Needs Claude Code, a free program from Anthropic. About 340 MB.", site: "https://code.claude.com/docs/en/setup" },
  anki: { name: "Anki", about: "Free flashcard app. Adds Anki and AnkiConnect, the free add-on that keeps it in step with OpenMCAT. About 220 MB.", site: "https://apps.ankiweb.net" },
  animations: { name: "Custom animations", about: "Lets the tutor draw new 3Blue1Brown-style animations with Manim. The built-in ones work without it. About 300 MB.", site: "https://docs.manim.community" },
};
export const useSetup = () => useApi<Record<SetupId, Job> & { ankiApp: boolean }>("/setup", ["setup"]).data;
export const openAnki = () => attempt(() => api("/setup/anki/open", "POST"), "Opening Anki…");
// The text beside a button: what it adds, or what went wrong and where to get it by hand
export function SetupText({ id, job, children }: { id: SetupId; job?: Job; children?: ReactNode }) {
  return job?.error && !job.busy ? <span className="warn" role="alert">{job.error} <a href={INFO[id].site} target="_blank" rel="noreferrer">Get it from the {INFO[id].name === "Custom animations" ? "Manim" : INFO[id].name} site</a></span> : <span className="dim">{children ?? INFO[id].about}</span>;
}
export function InstallBtn({ id, job, label = "Install", primary }: { id: SetupId; job?: Job; label?: string; primary?: boolean }) {
  if (job?.busy) return <span className="inst"><span>{job.step}{job.pct == null ? "…" : ` ${job.pct}%`}</span><i role="progressbar" aria-label={`Installing ${INFO[id].name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={job.pct ?? undefined} className={job.pct == null ? "any" : ""}><u style={{ width: job.pct == null ? undefined : `${job.pct}%` }} /></i></span>;
  return <Btn kind={primary ? "primary" : ""} disabled={!job} aria-label={`${job?.error ? "Try again to install" : label} ${INFO[id].name}`} onClick={() => attempt(() => api(`/setup/${id}`, "POST"))}>{job?.error ? "Try again" : label}</Btn>;
}
export function Extras() {
  const s = useSetup();
  return <ul className="accounts">{(["anki", "animations"] as const).map((id) => <li key={id}><div><b>{INFO[id].name}</b><SetupText id={id} job={s?.[id]}>{id === "anki" && s?.ankiApp && !s.anki.installed ? "Anki is here. Add AnkiConnect, its free add-on, to keep both in step." : undefined}</SetupText></div>{s?.[id].installed ? <span className="ok-t"><Check size={14} />Installed</span> : <InstallBtn id={id} job={s?.[id]} label={id === "anki" && s?.ankiApp ? "Add" : "Install"} />}</li>)}</ul>;
}
