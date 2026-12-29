// Copies of what the POS loads, so it opens and works when the server cannot be reached. Each answer that arrives is
// kept in the company's offline database (offlineDb `meta`), under the signed-in user: two people using one browser
// never see each other's lists. When the server cannot be reached, the kept copy is given instead, marked
// `offlineCopy: true`. With nothing kept yet, the original error is thrown, exactly as before.
import { useAuthStore } from "../store/authStore";
import { getOfflineDb } from "./offlineDb";
import { getTenantId, isNetworkFailure } from "./offlineBilling";

type Kept = { savedAt: string; value: unknown };

/** Who the copies belong to: company, then signed-in account. Null when nobody is signed in. */
export function copyOwner(): { tenant: number; user: string } | null {
  const tenant = getTenantId();
  const { role, userId } = useAuthStore.getState();
  if (!tenant || !role || userId == null) return null;
  return { tenant, user: `${role}:${userId}` };
}

const keyOf = (user: string, name: string) => `copy:${user}:${name}`;

/** An axios response holds functions and the browser request: keep only what the screens read. */
function storable(value: unknown): unknown {
  const v = value as { data?: unknown; status?: unknown; headers?: unknown; config?: unknown } | null;
  if (v && typeof v === "object" && "data" in v && "headers" in v && "config" in v) {
    return { data: v.data, status: v.status };
  }
  return value;
}

function asCopy(value: unknown): unknown {
  return value && typeof value === "object" && !Array.isArray(value) ? { ...value, offlineCopy: true } : value;
}

export async function keepCopy(name: string, value: unknown): Promise<void> {
  const owner = copyOwner();
  if (!owner) return;
  try {
    await getOfflineDb(owner.tenant).meta.put({
      key: keyOf(owner.user, name), value: { savedAt: new Date().toISOString(), value: storable(value) } satisfies Kept,
    });
  } catch {
    /* IndexedDB unavailable (private window, full disk): the POS just has no copy */
  }
}

export async function readCopy<T = unknown>(name: string): Promise<{ value: T; savedAt: string } | undefined> {
  const owner = copyOwner();
  if (!owner) return undefined;
  try {
    const row = await getOfflineDb(owner.tenant).meta.get(keyOf(owner.user, name));
    const kept = row?.value as Kept | undefined;
    return kept && "value" in kept ? { value: kept.value as T, savedAt: kept.savedAt } : undefined;
  } catch {
    return undefined;
  }
}

/** load() as usual; its answer is kept. When the server cannot be reached, the copy kept last is the answer. */
export async function withOfflineCopy<T>(name: string, load: () => Promise<T>): Promise<T> {
  let answer: T;
  try {
    answer = await load();
  } catch (error) {
    if (!isNetworkFailure(error)) throw error;
    const kept = await readCopy(name);
    if (kept === undefined) throw error;
    return asCopy(kept.value) as T;
  }
  void keepCopy(name, answer);
  return answer;
}

/** True when this answer came from the kept copy, not from the server. */
export const isOfflineCopy = (value: unknown) => Boolean((value as { offlineCopy?: boolean } | null)?.offlineCopy);
