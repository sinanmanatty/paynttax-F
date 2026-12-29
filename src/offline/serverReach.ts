// Can the app reach its server? navigator.onLine only says whether this computer has a network: a router whose
// internet is down, or a server that stopped answering, still reads "online", and a server on this same computer
// still answers when it reads "offline". So the server itself is checked:
//   * every API request reports here (api/api.ts). A request that fails without an answer (or with 502/503/504
//     from a proxy in front of the server), or that has no answer after SLOW_REQUEST_MS, starts one quick check of
//     the API root. Only when that check fails too is the server "lost": one slow or failed request never is.
//   * while lost, a new request fails at once as a network error (so the POS uses what it keeps for offline work
//     instead of waiting), a request still waiting is ended the same way, and the root is checked again every
//     RECHECK_MS and whenever the browser reports a change of network. The first answer ends it.
import { AxiosError, type InternalAxiosRequestConfig } from "axios";

export const PING_TIMEOUT_MS = 5_000;
export const SLOW_REQUEST_MS = 3_000;
export const RECHECK_MS = 5_000;

const PING_FLAG = "__serverReachPing";
const LOST_REASON = "paynttax-server-lost";

type Ping = () => Promise<unknown>;
type Listener = () => void;
type Tracked = { controller: AbortController | null; timer: ReturnType<typeof setTimeout> };

let ping: Ping | null = null;
let lost = false;
let checking: Promise<boolean> | null = null;
let recheck: ReturnType<typeof setInterval> | null = null;
let watchingBrowser = false;
const listeners = new Set<Listener>();
const waiting = new Map<InternalAxiosRequestConfig, Tracked>();

/** False once the server is known to be out of reach, until it answers again. */
export function serverReachable(): boolean {
  return !lost;
}

export function subscribeServerReach(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Marks a request config as the reachability check itself (never failed early, never watched). */
export function asPing<T extends object>(config: T): T {
  return Object.assign(config, { [PING_FLAG]: true });
}

const isPing = (config: unknown) => Boolean((config as Record<string, unknown> | undefined)?.[PING_FLAG]);

/** The request got no answer from the server: no response at all, or a proxy saying the server is not there. */
export function isUnreachableError(error: unknown): boolean {
  const e = error as { response?: { status?: number }; code?: string; config?: { signal?: AbortSignal } } | null;
  if (!e) return false;
  if (e.response) return [502, 503, 504].includes(Number(e.response.status));
  // Cancelled by the page itself (a newer search, a closed screen): says nothing about the server.
  if (e.code === AxiosError.ERR_CANCELED) return e.config?.signal?.reason === LOST_REASON;
  return true;
}

function notify() {
  listeners.forEach((listener) => {
    try {
      listener();
    } catch {
      /* a listener's error must not stop the others */
    }
  });
}

function setLost(next: boolean) {
  if (lost === next) return;
  lost = next;
  if (next) {
    waiting.forEach(({ controller }) => controller?.abort(LOST_REASON));
    if (!recheck) recheck = setInterval(() => void checkServer(), RECHECK_MS);
  } else if (recheck) {
    clearInterval(recheck);
    recheck = null;
  }
  notify();
}

/** After a request got no answer: true when the server is out of reach (known lost, the browser has no network, or
 *  the check gets no answer either). A slow answer from a server that is there does not count: the POS then keeps
 *  asking the server instead of answering from what it kept. */
export async function outOfReach(): Promise<boolean> {
  if (lost || (typeof navigator !== "undefined" && navigator.onLine === false)) return true;
  return !(await checkServer());
}

/** One check at a time. Resolves true when the server answered (any HTTP answer counts, even 401 or 404). */
export function checkServer(): Promise<boolean> {
  if (!ping) return Promise.resolve(!lost);
  if (checking) return checking;
  checking = ping()
    .then(() => true, (error) => !isUnreachableError(error))
    .then((answered) => {
      setLost(!answered);
      return answered;
    })
    .finally(() => {
      checking = null;
    });
  return checking;
}

function watchBrowserNetwork() {
  if (watchingBrowser || typeof window === "undefined") return;
  watchingBrowser = true;
  window.addEventListener("online", () => void checkServer());
  window.addEventListener("offline", () => void checkServer());
}

/** api/api.ts gives the check to run (GET of the API root), so this module never imports the API client. */
export function configureServerReach(check: Ping) {
  ping = check;
  watchBrowserNetwork();
}

function networkError(config: InternalAxiosRequestConfig): AxiosError {
  // `request` set, no `response`: read everywhere as "the server could not be reached".
  return new AxiosError("Network Error", AxiosError.ERR_NETWORK, config, {});
}

function combine(own: AbortSignal, theirs: unknown): AbortSignal | null {
  if (!theirs) return own;
  const any = (AbortSignal as unknown as { any?: (signals: AbortSignal[]) => AbortSignal }).any;
  return typeof any === "function" && theirs instanceof AbortSignal ? any([own, theirs]) : null;
}

/** Request interceptor. */
export function trackRequest(config: InternalAxiosRequestConfig): InternalAxiosRequestConfig {
  if (isPing(config)) return config;
  if (lost) throw networkError(config);
  const own = new AbortController();
  const signal = combine(own.signal, config.signal);
  if (signal) config.signal = signal;
  const timer = setTimeout(() => void checkServer(), SLOW_REQUEST_MS);
  waiting.set(config, { controller: signal ? own : null, timer });
  return config;
}

function settle(config: unknown) {
  const tracked = waiting.get(config as InternalAxiosRequestConfig);
  if (!tracked) return;
  clearTimeout(tracked.timer);
  waiting.delete(config as InternalAxiosRequestConfig);
}

/** Response interceptor, answer side: the server is there. */
export function noteAnswer<T extends { config?: unknown }>(response: T): T {
  settle(response.config);
  if (lost && !isPing(response.config)) setLost(false);
  return response;
}

/** Response interceptor, error side. A request ended because the server was lost fails as a network error. */
export function noteFailure(error: unknown): unknown {
  const e = error as AxiosError | null;
  const config = e?.config as InternalAxiosRequestConfig | undefined;
  settle(config);
  if (!config || isPing(config)) return error;
  if (e?.code === AxiosError.ERR_CANCELED && (config.signal as AbortSignal | undefined)?.reason === LOST_REASON) {
    return networkError(config);
  }
  if (e?.response && ![502, 503, 504].includes(e.response.status)) {
    if (lost) setLost(false);
    return error;
  }
  if (isUnreachableError(error)) void checkServer();
  return error;
}

/** Tests only. */
export function resetServerReachForTests() {
  waiting.forEach(({ timer }) => clearTimeout(timer));
  waiting.clear();
  if (recheck) clearInterval(recheck);
  recheck = null;
  checking = null;
  lost = false;
  ping = null;
  listeners.clear();
}
