// A temporary listener on the local network that accepts photos from a phone and nothing else
import { networkInterfaces } from "node:os";
import QRCode from "qrcode";
import { saveImage, saveNote, transcribe } from "./notes.ts";
import { uid } from "./db.ts";
let srv: ReturnType<typeof Bun.serve> | null = null, token = "", timer: Timer | null = null;
const ip = () => { const all = Object.entries(networkInterfaces()).flatMap(([n, a]) => (a ?? []).filter((x) => x.family === "IPv4" && !x.internal).map((x) => ({ n, a: x.address }))); return (all.find((x) => /^en\d/.test(x.n)) ?? all[0])?.a; };

export function stopPhone() { srv?.stop(true); srv = null; token = ""; if (timer) clearTimeout(timer); }
export async function startPhone() {
  const host = ip(); if (!host) throw new Error("This computer is not on a network.");
  stopPhone();
  token = crypto.randomUUID().replace(/-/g, "");
  const mine = token;
  srv = Bun.serve({ hostname: host, port: 0, maxRequestBodySize: 120e6, async fetch(req) {
    if (new URL(req.url).pathname !== `/${mine}`) return new Response("Not found", { status: 404 });
    if (req.method === "GET") return new Response(PAGE, { headers: { "content-type": "text/html; charset=utf-8", "referrer-policy": "no-referrer" } });
    if (req.method !== "POST") return new Response("", { status: 405 });
    try {
      const files = (await req.formData()).getAll("photos").filter((f): f is File => typeof f !== "string").slice(0, 10);
      if (!files.length) throw new Error("No photos received.");
      const images: string[] = []; for (const f of files) images.push(await saveImage(await f.arrayBuffer()));
      const n = saveNote({ title: "New photo note", images, status: "reading" }); transcribe(n.id);
      return Response.json({ ok: true });
    } catch (e: any) { return Response.json({ error: e.message }, { status: 400 }); }
  } });
  timer = setTimeout(stopPhone, 15 * 60e3);
  const url = `http://${host}:${srv.port}/${token}`;
  return { url, qr: await QRCode.toString(url, { type: "svg", margin: 1 }), minutes: 15 };
}
const PAGE = `<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><title>Add notes to OpenMCAT</title>
<style>body{font:17px -apple-system,system-ui,sans-serif;margin:0;padding:32px 20px;background:#17181c;color:#e9e8e4;text-align:center}label,button{display:block;width:100%;box-sizing:border-box;padding:18px;border-radius:12px;font:inherit;font-weight:600;border:0;margin:14px 0}label{background:#338ced;color:#08121d}button{background:#2a2c33;color:inherit}input{display:none}#p{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}#p img{height:110px;border-radius:8px}</style>
<h1 style="font-size:24px">Add handwritten notes</h1><p>Photograph up to 10 pages. They go straight to your computer.</p>
<label>Take a photo<input type=file accept="image/*" capture=environment id=a></label><label style="background:#2a2c33;color:#e9e8e4">Choose from library<input type=file accept="image/*" multiple id=b></label><div id=p></div><button id=s hidden>Send</button><p id=m role=status></p>
<script>const F=[];const add=e=>{for(const f of e.target.files){F.push(f);const i=new Image;i.src=URL.createObjectURL(f);p.append(i)}e.target.value='';s.hidden=!F.length;s.textContent='Send '+F.length+(F.length>1?' photos':' photo');m.textContent=''};a.onchange=add;b.onchange=add;
s.onclick=async()=>{s.disabled=true;m.textContent='Sending…';const d=new FormData;F.forEach(f=>d.append('photos',f));try{const r=await(await fetch(location.href,{method:'POST',body:d})).json();if(r.error)throw Error(r.error);m.textContent='Sent. Your computer is reading them now.';F.length=0;p.innerHTML='';s.hidden=true}catch(e){m.textContent=e.message||'Could not send. Check that both devices are on the same Wi-Fi.'}s.disabled=false}</script>`;
