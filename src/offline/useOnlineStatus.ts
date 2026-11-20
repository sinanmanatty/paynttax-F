import { useEffect, useState } from "react";
import { requestPersistentStorage } from "./persistentStorage";

export function useOnlineStatus(): { online: boolean; persisted: boolean } {
  const [online, setOnline] = useState(() => (typeof navigator === "undefined" ? true : navigator.onLine !== false));
  const [persisted, setPersisted] = useState(false);

  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
    };
  }, []);

  useEffect(() => {
    let alive = true;
    requestPersistentStorage(typeof navigator === "undefined" ? undefined : navigator.storage).then((ok) => {
      if (alive) setPersisted(ok);
    });
    return () => {
      alive = false;
    };
  }, []);

  return { online, persisted };
}
