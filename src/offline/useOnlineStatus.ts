import { useEffect, useState, useSyncExternalStore } from "react";
import { requestPersistentStorage } from "./persistentStorage";
import { checkServer, serverReachable, subscribeServerReach } from "./serverReach";

/** online: the app's server can be reached (offline/serverReach), not only "this computer has a network". */
export function useOnlineStatus(): { online: boolean; persisted: boolean } {
  const online = useSyncExternalStore(subscribeServerReach, serverReachable, () => true);
  const [persisted, setPersisted] = useState(false);

  useEffect(() => {
    // Opened with no network: find out now whether the server is still there (it can be on this computer).
    if (typeof navigator !== "undefined" && navigator.onLine === false) void checkServer();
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
