type Fn = (e: any) => void;
const subs = new Set<Fn>();
export const subscribe = (f: Fn) => { subs.add(f); return () => subs.delete(f); };
export const emit = (e: any) => { for (const f of subs) try { f(e); } catch {} };
