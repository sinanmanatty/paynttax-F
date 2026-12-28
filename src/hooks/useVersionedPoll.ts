// Asks one endpoint for the whole current state every few seconds; the server answers "unchanged" when nothing moved.
// Same rules as the kitchen screen (utils/kdsPolling.ts): slower after failures, at once when the tab or the
// connection comes back, and a reload asked for while an answer is on its way runs right after it.
import { useCallback, useEffect, useRef, useState } from "react";
import { kdsPollDelay } from "../utils/kdsPolling";

type Answer = { data?: { unchanged?: boolean; version?: string } & Record<string, any> };

export function useVersionedPoll(ask: (version: string | null) => Promise<Answer>, onState: (state: Record<string, any>) => void) {
  const [lastAnswerAt, setLastAnswerAt] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const askRef = useRef(ask);
  askRef.current = ask;
  const onStateRef = useRef(onState);
  onStateRef.current = onState;
  const version = useRef<string | null>(null);
  const failures = useRef(0);
  const running = useRef<Promise<void> | null>(null);
  const alive = useRef(true);

  const once = useCallback(async () => {
    try {
      const { data } = await askRef.current(version.current);
      if (!alive.current) return;
      failures.current = 0;
      setFailed(false);
      setLastAnswerAt(Date.now());
      if (!data || data.unchanged) return;
      version.current = data.version ?? null;
      onStateRef.current(data);
    } catch {
      failures.current += 1;
      if (alive.current) setFailed(true);
    }
  }, []);

  /** Ask now. An answer already on its way may be older than the change just made, so it asks again after that one. */
  const reload = useCallback(async () => {
    while (running.current) await running.current;
    running.current = once().finally(() => {
      running.current = null;
    });
    await running.current;
  }, [once]);

  useEffect(() => {
    alive.current = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    const tick = async () => {
      clearTimeout(timer);
      if (!running.current) await reload();
      if (stopped) return;
      clearTimeout(timer);
      timer = setTimeout(tick, kdsPollDelay(failures.current));
    };
    const back = () => {
      if (document.visibilityState !== "hidden") void tick();
    };
    void tick();
    window.addEventListener("online", back);
    document.addEventListener("visibilitychange", back);
    return () => {
      stopped = true;
      alive.current = false;
      clearTimeout(timer);
      window.removeEventListener("online", back);
      document.removeEventListener("visibilitychange", back);
    };
  }, [reload]);

  return { reload, lastAnswerAt, failed };
}
