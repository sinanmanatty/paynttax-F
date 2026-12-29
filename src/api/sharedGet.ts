import type { AxiosResponse } from "axios";
import api from "./api";

// Identical GETs that start while one is still in flight share that one request: several parts of one
// screen asking for the same list as it opens (the POS asked for the banks three times) make one call.
// Nothing is kept once the reply arrives, so the next load always reads fresh data. Each caller gets its
// own copy of the data, so one caller sorting or editing its list cannot change another caller's.
const inFlight = new Map<string, Promise<AxiosResponse>>();

export function sharedGet<T = any>(url: string): Promise<AxiosResponse<T>> {
  let pending = inFlight.get(url);
  if (!pending) {
    pending = api.get(url).finally(() => inFlight.delete(url));
    inFlight.set(url, pending);
  }
  return pending.then((res) => ({ ...res, data: structuredClone(res.data) }));
}
