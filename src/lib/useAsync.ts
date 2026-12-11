import { useCallback, useEffect, useRef, useState } from "react";

/** Polling aman: tidak menumpuk request, berhenti saat tab tersembunyi, mengabaikan hasil setelah unmount. */
export function usePoll<T>(fn: () => Promise<T>, everyMs: number, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [at, setAt] = useState<Date | null>(null);
  const busy = useRef(false);
  const fnRef = useRef(fn);
  fnRef.current = fn;

  const run = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const d = await fnRef.current();
      setData(d); setError(null); setAt(new Date());
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      busy.current = false; setLoading(false);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    const tick = () => { if (alive && !document.hidden) void run(); };
    tick();
    const id = setInterval(tick, everyMs);
    const vis = () => { if (!document.hidden) tick(); };
    document.addEventListener("visibilitychange", vis);
    return () => { alive = false; clearInterval(id); document.removeEventListener("visibilitychange", vis); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [everyMs, run, ...deps]);

  return { data, error, loading, at, reload: run };
}
