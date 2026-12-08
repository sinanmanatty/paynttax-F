import axios from "axios";
import { useEffect, useState } from "react";

import { useAuthStore } from "../../store/authStore";
import {
  getUnassignedLegacyPurchaseSummary,
  type DashboardBranchScope,
  type UnassignedLegacyPurchaseSummary,
} from "../../services/dashboardService";
import { numberLocale } from "../../utils/currency";
import { moneyDigits } from "../../utils/money";

type PanelState =
  | { kind: "loading" }
  | { kind: "ready"; summary: UnassignedLegacyPurchaseSummary }
  | { kind: "forbidden" | "migration" | "error" };

function validSummary(value: UnassignedLegacyPurchaseSummary | undefined): value is UnassignedLegacyPurchaseSummary {
  return value?.branchId === null
    && Number.isInteger(value.purchaseCount) && value.purchaseCount >= 0
    && Number.isInteger(value.postedPurchaseCount) && value.postedPurchaseCount >= 0
    && Number.isFinite(value.postedPurchaseTotal);
}

export default function UnassignedLegacyPurchasePanel({ scope }: { scope: DashboardBranchScope }) {
  const role = useAuthStore((state) => state.role);
  const tenantId = useAuthStore((state) => state.userId);
  const enabled = role === "admin" && tenantId != null && scope === "all";
  const [result, setResult] = useState<{ key: string; state: PanelState } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const requestKey = `${tenantId}:${attempt}`;

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    getUnassignedLegacyPurchaseSummary()
      .then((response) => {
        if (!active) return;
        const summary = response.data?.data;
        setResult({ key: requestKey, state: response.data?.success && validSummary(summary)
          ? { kind: "ready", summary }
          : { kind: "error" } });
      })
      .catch((error: unknown) => {
        if (!active) return;
        const status = axios.isAxiosError(error) ? error.response?.status : undefined;
        setResult({ key: requestKey, state: { kind: status === 403 ? "forbidden" : status === 503 ? "migration" : "error" } });
      });
    return () => { active = false; };
  }, [enabled, requestKey]);

  if (!enabled) return null;
  const state: PanelState = result?.key === requestKey ? result.state : { kind: "loading" };

  return (
    <section aria-label="Unassigned Legacy purchases" className="mt-3 rounded-md border border-slate-200 bg-white p-4 shadow-sm">
      <h2 className="text-base font-semibold text-slate-950">Unassigned Legacy purchases</h2>
      <p className="mt-1 text-xs text-slate-500">Tenant-wide history with no verified branch. Excluded from individual branch totals.</p>
      {state.kind === "loading" && <p role="status" className="mt-3 text-sm text-slate-500">Loading unassigned purchases…</p>}
      {state.kind === "forbidden" && <p role="alert" className="mt-3 text-sm text-red-700">Admin access required for this report.</p>}
      {state.kind === "migration" && <p role="alert" className="mt-3 text-sm text-amber-700">Purchase branch migration is required before this report is available.</p>}
      {state.kind === "error" && (
        <div role="alert" className="mt-3 flex items-center gap-3 text-sm text-red-700">
          <span>Could not load unassigned purchases.</span>
          <button type="button" onClick={() => setAttempt((value) => value + 1)} className="rounded border border-red-200 px-2 py-1 font-semibold">Retry</button>
        </div>
      )}
      {state.kind === "ready" && (
        <>
          {state.summary.purchaseCount === 0 && <p role="status" className="mt-3 text-sm text-slate-500">No unassigned purchases.</p>}
          <div className="mt-3 grid gap-3 md:grid-cols-3">
            <div><p className="text-xs text-slate-500">All unassigned purchases</p><p className="text-xl font-semibold">{state.summary.purchaseCount}</p></div>
            <div><p className="text-xs text-slate-500">Posted unassigned purchases</p><p className="text-xl font-semibold">{state.summary.postedPurchaseCount}</p></div>
            <div><p className="text-xs text-slate-500">Posted purchase grand total</p><p className="text-xl font-semibold">{state.summary.postedPurchaseTotal.toLocaleString(numberLocale(), moneyDigits())}</p></div>
          </div>
          <p className="mt-2 text-xs text-slate-500">Grand total is purchase value before returns or settlements; it is not inventory valuation or cash paid.</p>
        </>
      )}
    </section>
  );
}
