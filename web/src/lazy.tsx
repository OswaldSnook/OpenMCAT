// Parts of the app that load after the first screen is up
import { Suspense, lazy, useState } from "react";
import { loadMath } from "./md";
// Remembers what has arrived. React waits 300 ms before it shows a lazy part, even one that is already here.
const got = new Map<any, any>(), kept = (f: () => Promise<any>) => { const g = () => f().then((m) => { got.set(g, m); return m; }); return g; };
const views = kept(() => import("./views")), models = kept(() => import("./models")), plan = kept(() => import("./plan")), quiz = kept(() => import("./quiz")), exam = kept(() => import("./exam")), visual = kept(() => import("./visual")), settings = kept(() => import("./settings")), intro = kept(() => import("./intro")), palette = kept(() => import("./palette")), connect = kept(() => import("./connect"));
const part = <P extends object>(load: () => Promise<any>, name: string) => {
  const Later = lazy(() => load().then((m) => ({ default: m[name] as React.ComponentType<P> })));
  return (p: P & { wait?: any }) => { const { wait = null, ...rest } = p, [Now] = useState(() => got.get(load)?.[name] ?? null); return Now ? <Now {...(rest as any)} /> : <Suspense fallback={wait}><Later {...(rest as any)} /></Suspense>; };
};
export const Cards = part<any>(views, "Cards"), Library = part<any>(views, "Library"), Reference = part<any>(views, "ReferencePage"), Mistakes = part<any>(views, "Mistakes"), Notes = part<any>(views, "Notes"), Practice = part<any>(views, "Practice"), QuizPage = part<any>(views, "QuizPage"), Section = part<any>(views, "Section"), Visuals = part<any>(views, "Visuals");
export const Plan = part<any>(plan, "Plan"), Progress = part<any>(plan, "Progress"), Tasks = part<any>(plan, "Tasks"), Quiz = part<any>(quiz, "Quiz"), Exam = part<any>(exam, "Exam"), Visual = part<any>(visual, "Visual"), VisualPage = part<any>(visual, "VisualPage"), ModelPage = part<any>(visual, "ModelPage");
export const Settings = part<any>(settings, "Settings"), Intro = part<any>(intro, "Intro"), Palette = part<any>(palette, "Palette"), Shortcuts = part<any>(palette, "Shortcuts"), Connect = part<any>(connect, "Connect");
// Fetch the rest once the app is idle, so the first click on anything is instant
export const warm = () => { const idle = (window as any).requestIdleCallback ?? ((f: any) => setTimeout(f, 300)), list = [views, plan, quiz, visual, loadMath, models, palette, settings, connect, exam]; const next = () => { const f = list.shift(); if (f) f().then(() => idle(next), () => {}); }; idle(next); };
