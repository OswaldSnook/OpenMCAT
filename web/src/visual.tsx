import { useEffect, useRef } from "react";
import { LoaderCircle, Maximize2, MessageCircleQuestion } from "lucide-react";
import { ask, go, useApi } from "./api";
import { MODELS, Model } from "./models";
import { nameTab, set as setLayout } from "./store";
import { IconBtn, Loading } from "./ui";

// Shows a frame from inside the animation until it is played, then starts from the beginning
export function Film({ src }: { src: string }) {
  const fresh = useRef(true);
  return <video src={src} controls playsInline preload="metadata" onLoadedMetadata={(e) => { if (fresh.current) e.currentTarget.currentTime = Math.min(8, e.currentTarget.duration * 0.4); }} onPlay={(e) => { if (fresh.current) { fresh.current = false; e.currentTarget.currentTime = 0; } }} />;
}

export function Visual({ id, large }: { id: string; large?: boolean }) {
  const { data: v, error } = useApi(`/visuals/${id}`, ["visual"]);
  useEffect(() => { if (large && v?.title) nameTab(`visual:${id}`, v.title); }, [v?.title]);
  if (error) return <p className="dim">This visual was deleted.</p>; if (!v) return <Loading />;
  return <figure className={`visual ${large ? "large" : ""}`}><figcaption><b>{v.title}</b>{v.status === "ready" && <IconBtn label="Quiz me on this" onClick={() => ask(`Quiz me on “${v.title}” from memory, three short questions, one at a time.`)}><MessageCircleQuestion size={15} /></IconBtn>}{!large && v.status === "ready" && <IconBtn label="Open large" onClick={() => { go(`/visual/${id}`); if (v.spec?.model === "diagram") setLayout({ full: true }); /* the side panel can be narrower than the chat */ }}><Maximize2 size={14} /></IconBtn>}</figcaption>
    {v.kind === "interactive" ? <Model name={v.spec.model} params={v.spec.params} /> : v.status === "ready" ? <Film src={v.file} /> : v.status === "failed" ? <p className="dim">The animation did not render: {v.error}</p> : <div className="rendering" role="status"><LoaderCircle className="spin" size={18} />Rendering the animation. This takes 10 to 60 seconds.</div>}</figure>;
}
export const VisualPage = ({ id }: { id: string }) => <div className="page"><div className="page-in"><Visual id={id} large /></div></div>;
export function ModelPage({ name, params }: { name: string; params: any }) {
  const M = MODELS[name], title = params.title ?? M?.title ?? "Model"; useEffect(() => nameTab(`model:${name}`, title), [title]);
  return <div className="page"><div className="page-in"><figure className="visual large"><figcaption><b>{title}</b><IconBtn label="Ask about this" onClick={() => ask(`Teach me the main idea behind “${title}”, then check me.`)}><MessageCircleQuestion size={15} /></IconBtn></figcaption><Model key={JSON.stringify(params)} name={name} params={params} /></figure></div></div>;
}
