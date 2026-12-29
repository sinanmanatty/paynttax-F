// src/api/api.ts

import axios, { type InternalAxiosRequestConfig } from "axios";
import { useAuthStore } from "../store/authStore";
// @ts-expect-error Branch scope store is JavaScript, matching the existing frontend runtime.
import { scopeForTenant, useBranchScopeStore } from "../store/branchScopeStore.js";
import { endSupportSession, getSupportReturn } from "../utils/supportSession";
import { stripServerErrorCode } from "../utils/apiError";
import {
  asPing, configureServerReach, noteAnswer, noteFailure, PING_TIMEOUT_MS, trackRequest,
} from "../offline/serverReach";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000",
});

// Is the server there? A failed or very slow request makes offline/serverReach check the API root (needs no
// login); while the server is out of reach requests fail at once, so the POS can bill offline without waiting.
configureServerReach(() => api.get("/", asPing({ timeout: PING_TIMEOUT_MS })));
api.interceptors.request.use(trackRequest);

// ADD TOKEN AUTOMATICALLY
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token");

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    const auth = useAuthStore.getState();
    if (auth.role === "admin" && auth.userId != null) {
      const requestUrl = new URL(api.getUri(config), window.location.origin);
      const legacyUrl = new URL(
        api.getUri({ baseURL: config.baseURL, url: "/dashboard/admin/unassigned-legacy" }),
        window.location.origin,
      );
      const isLegacyReport = requestUrl.origin === legacyUrl.origin
        && requestUrl.pathname.replace(/\/+$/, "") === legacyUrl.pathname.replace(/\/+$/, "");
      if (!isLegacyReport) {
        const branchScope = scopeForTenant(useBranchScopeStore.getState(), auth.userId);
        if (typeof branchScope === "number") {
          config.headers.set("X-Transaction-Branch-Id", String(branchScope));
        }
      }
    }

    return config;
  },

  (error) => {
    return Promise.reject(error);
  },
);

// Opt-in Billing diagnostics: visit /billing?billingPerf=1 in development.
// Only endpoint labels and timings are emitted; no URL parameters or payloads.
type TimedConfig = InternalAxiosRequestConfig & {
  __billingPerfStart?: number;
  __billingPerfLabel?: string;
};
const billingPerfEnabled = () => import.meta.env.DEV
  && window.location.pathname === "/billing"
  && new URLSearchParams(window.location.search).get("billingPerf") === "1";
if (billingPerfEnabled()) performance.setResourceTimingBufferSize(2000);
const billingPerfLabel = (url: string) => {
  const path = new URL(url, window.location.origin).pathname;
  if (/^\/customer\/\d+$/.test(path)) return "customer detail";
  return ({
    "/customer": "customers", "/profile/me": "profile/currency",
    "/sale/next-no": "invoice number", "/product": "products",
    "/tax": "taxes", "/tax-components": "tax components",
  } as Record<string, string>)[path];
};
api.interceptors.request.use((config) => {
  if (config.method?.toUpperCase() !== "GET" || !billingPerfEnabled()) return config;
  const label = billingPerfLabel(config.url ?? "");
  if (!label) return config;
  (config as TimedConfig).__billingPerfStart = performance.now();
  (config as TimedConfig).__billingPerfLabel = label;
  config.headers.set("X-Paynttax-Perf", "billing");
  return config;
});
const logBillingTiming = (
  config: TimedConfig,
  headers?: Record<string, unknown>,
  status?: number,
) => {
  if (config.__billingPerfStart === undefined) return;
  const completedAt = performance.now();
  const requestUrl = new URL(api.getUri(config), window.location.origin).href;
  const resources = performance.getEntriesByType("resource") as PerformanceResourceTiming[];
  const requestPath = new URL(requestUrl).pathname;
  const resource = resources
    .filter((entry) => entry.name === requestUrl
      && entry.startTime >= config.__billingPerfStart! - 1
      && entry.responseEnd <= completedAt)
    .sort((a, b) => b.responseEnd - a.responseEnd)[0];
  console.info("[billing-perf]", config.__billingPerfLabel, JSON.stringify({
    startMs: Math.round(config.__billingPerfStart),
    httpMs: Math.round(completedAt - config.__billingPerfStart),
    status: status ?? "network error",
    serverTiming: headers?.["server-timing"] ?? "unavailable",
    sqlCount: headers?.["x-sql-count"] ?? "unavailable",
    requestPath,
    resourceStartMs: resource ? Math.round(resource.startTime) : "unavailable",
    resourceDurationMs: resource ? Math.round(resource.duration) : "unavailable",
    fetchToRequestMs: resource?.requestStart && resource.fetchStart
      ? Math.round(resource.requestStart - resource.fetchStart) : "unavailable",
    requestToFirstByteMs: resource?.responseStart && resource.requestStart
      ? Math.round(resource.responseStart - resource.requestStart) : "unavailable",
    downloadMs: resource?.responseEnd && resource.responseStart
      ? Math.round(resource.responseEnd - resource.responseStart) : "unavailable",
    responseToHandlerMs: resource?.responseEnd
      ? Math.round(completedAt - resource.responseEnd) : "unavailable",
  }));
};
let redirectingOn401 = false;

api.interceptors.response.use((response) => {
  logBillingTiming(response.config, response.headers, response.status);
  return response;
}, (error) => {
  if (axios.isAxiosError(error) && error.config) {
    logBillingTiming(error.config, error.response?.headers, error.response?.status);
  }
  // "PURCHASE_PO_QTY_EXCEEDED: ..." reaches the screen as the readable message only.
  stripServerErrorCode(error);
  if (axios.isAxiosError(error) && error.response?.status === 401) {
    const reqUrl = String(error.config?.url || "");
    // /support/end answers 401 for a session that already ended: never a sign-out.
    const isAuthRequest = /\/auth\//.test(reqUrl) || /\/support\/end\b/.test(reqUrl);
    // A support token refused (session ended or expired, P6-F02): put the owner back
    // instead of signing everyone out.
    if (!isAuthRequest && !redirectingOn401 && typeof window !== "undefined" && getSupportReturn()) {
      redirectingOn401 = true;
      const path = endSupportSession();
      window.location.replace(path || "/dashboard");
      return Promise.reject(error);
    }
    if (!isAuthRequest && !redirectingOn401 && typeof window !== "undefined") {
      localStorage.removeItem("token");
      useAuthStore.getState().logout();
      const path = window.location.pathname;
      if (path !== "/" && path !== "/login" && path !== "/platform/login") {
        redirectingOn401 = true;
        // One sign-in page for every account type.
        window.location.replace("/login");
      }
    }
  }
  // 402 = the tenant's trial or paid period has ended and the account is
  // read-only. The page still shows the server's message; the event lets the
  // subscription banner refresh without every page knowing about it.
  if (axios.isAxiosError(error) && error.response?.status === 402) {
    window.dispatchEvent(new CustomEvent("paynttax:subscription-read-only"));
  }
  return Promise.reject(error);
});

api.interceptors.response.use(noteAnswer, (error) => Promise.reject(noteFailure(error)));

export default api;
