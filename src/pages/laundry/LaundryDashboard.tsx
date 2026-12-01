// Laundry dashboard (spec v5 section 5), rendered by the existing Dashboard page for
// LAUNDRY companies only. Staff see their own branch (backend scope).
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Printer, RefreshCw, Search, Shirt, ShoppingBag, Wallet, ReceiptText } from "lucide-react";
import Layout from "../../components/layout/Layout";
import api from "../../api/api";
import { selectCls } from "../../components/Billing/billingStyles";
import { useAuthStore } from "../../store/authStore";
import { laundryApi, type LaundryAny } from "../../services/laundry/laundryService";
import { btnPrimary, btnSecondary } from "./LaundryCommon";
import {
  KpiCard, Panel, PaymentSplit, StageStrip, TopServices, TrendCharts, UncollectedAging, WorkQueue, type QueueTab,
} from "./LaundryDashboardWidgets";
import { dayLabel, money, narrow, plural } from "./laundryFormat";

const REFRESH_MS = 60_000;
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const longDate = (iso: string) => `${WEEKDAYS[new Date(`${iso}T00:00:00`).getDay()]}, ${dayLabel(iso)} ${iso.slice(0, 4)}`;

// Until the user picks a tab, show the most urgent list that has orders.
const urgentTab = (data: LaundryAny): QueueTab =>
  data.late ? "overdue" : data.due_today ? "due" : data.ready_for_pickup ? "ready" : "recent";

export default function LaundryDashboard() {
  const navigate = useNavigate();
  const isAdmin = useAuthStore((s) => s.role) === "admin";
  const [branches, setBranches] = useState<{ id: number; name: string }[]>([]);
  const [branchId, setBranchId] = useState<number | null>(null);
  const [days, setDays] = useState<7 | 30>(7);
  const [result, setResult] = useState<{ key: string; data: LaundryAny; at: Date } | null>(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState<QueueTab | null>(null);
  const latest = useRef(0);
  const queueRef = useRef<HTMLDivElement>(null);
  const key = `${branchId ?? "all"}-${days}`;

  useEffect(() => {
    if (!isAdmin) return;
    api.get("/branch").then((r) => setBranches((r.data?.data || []).map((b: LaundryAny) => ({ id: b.id, name: b.name }))))
      .catch(() => setBranches([]));
  }, [isAdmin]);

  const fetchData = useCallback(() => {
    const request = ++latest.current;
    return laundryApi.dashboard(branchId, days)
      .then((data) => {
        if (request !== latest.current) return; // an older filter answered late
        if (!data?.stages) {
          setError("The server is running an older version. Restart or update the backend.");
          return;
        }
        setResult({ key: `${branchId ?? "all"}-${days}`, data, at: new Date() });
        setError("");
      })
      .catch(() => {
        if (request === latest.current) setError("Laundry dashboard could not be loaded.");
      })
      .finally(() => {
        if (request === latest.current) setRefreshing(false);
      });
  }, [branchId, days]);

  // Load on filter change, then refresh every minute while the tab is visible.
  useEffect(() => {
    void fetchData();
    const refreshIfVisible = () => { if (!document.hidden) void fetchData(); };
    const timer = window.setInterval(refreshIfVisible, REFRESH_MS);
    document.addEventListener("visibilitychange", refreshIfVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshIfVisible);
    };
  }, [fetchData]);

  const data = result?.data;
  const outdated = !!result && result.key !== key;
  const trend: LaundryAny[] = data?.trend || [];
  const lastWeek = (field: string) => trend.slice(-7).map((d) => Number(d[field] || 0));
  const showLate = () => {
    setTab("overdue");
    queueRef.current?.scrollIntoView?.({ behavior: "smooth", block: "nearest" });
  };

  return (
    <Layout>
      <div className="space-y-3">
        <header className="flex flex-wrap items-center gap-2">
          <div className="mr-auto">
            <h1 className="text-lg font-semibold text-[#102c57]">Laundry Dashboard</h1>
            <p className="text-xs text-slate-500">
              {result ? `${longDate(result.data.date)} · Updated ${result.at.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : "\u00a0"}
            </p>
          </div>
          {isAdmin && branches.length > 1 ? (
            <select className={`${narrow(selectCls)} w-48`} aria-label="Branch" value={branchId ?? ""}
              onChange={(e) => setBranchId(e.target.value ? Number(e.target.value) : null)}>
              <option value="">All branches</option>
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          ) : null}
          <button type="button" className={btnSecondary} aria-label="Refresh" title="Refreshes every minute" disabled={refreshing}
            onClick={() => { setRefreshing(true); void fetchData(); }}>
            <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} aria-hidden="true" />
          </button>
          <button type="button" className={btnSecondary} onClick={() => navigate("/laundry/orders")}>
            <Search className="h-4 w-4" aria-hidden="true" />Orders & Lookup
          </button>
          <button type="button" className={btnPrimary} onClick={() => navigate("/laundry/new")}>
            <Plus className="h-4 w-4" aria-hidden="true" />New Order
          </button>
        </header>

        {error ? (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}{result ? " Showing the last loaded figures." : ""}
          </p>
        ) : null}

        {data ? (
          <div className={`space-y-3 transition-opacity ${outdated ? "opacity-50" : ""}`} aria-busy={outdated}>
            {data.tags_not_printed ? (
              <button type="button" onClick={() => navigate("/laundry/orders")}
                className="flex w-full items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-left text-sm font-semibold text-amber-800">
                <Printer className="h-4 w-4 shrink-0" aria-hidden="true" />{plural(data.tags_not_printed, "order")}: tags not printed
              </button>
            ) : null}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <KpiCard label="Orders today" icon={ShoppingBag} value={data.orders_today}
                current={data.orders_today} previous={data.yesterday.orders} spark={lastWeek("orders")} />
              <KpiCard label="Pieces in" icon={Shirt} value={data.pieces_in}
                current={data.pieces_in} previous={data.yesterday.pieces} spark={lastWeek("pieces")} />
              <KpiCard label="Collections today" icon={Wallet} value={money(data.collections_today)} format={money}
                current={data.collections_today} previous={data.yesterday.collections} spark={lastWeek("collections")} />
              <KpiCard label="Pending payments" icon={ReceiptText} value={money(data.outstanding)}
                hint={`${plural(data.outstanding_orders, "order")} with a balance · ${data.outstanding_delivered ?? 0} handed over`} />
            </div>

            <StageStrip stages={data.stages} onOpen={(path) => navigate(path)} onLate={showLate} />

            {/* Two independent columns, so a short list never leaves a gap under it. */}
            <div className="grid items-start gap-3 lg:grid-cols-3">
              <div className="min-w-0 space-y-3 lg:col-span-2">
                <div ref={queueRef}>
                  <WorkQueue data={data} tab={tab ?? urgentTab(data)} onTab={setTab}
                    onOpen={(id) => navigate(`/laundry/orders/${id}`)} onViewAll={(path) => navigate(path)} />
                </div>
                <Panel title={`Last ${data.days} days`} aside={
                  <div className="inline-flex overflow-hidden rounded-md border border-slate-300" role="group" aria-label="Trend period">
                    {([7, 30] as const).map((n) => (
                      <button key={n} type="button" aria-pressed={days === n} onClick={() => setDays(n)}
                        className={`px-3 py-1 text-xs font-semibold ${days === n ? "bg-[#0146AD] text-white" : "bg-white text-[#102c57] hover:bg-slate-50"}`}>
                        {n} days
                      </button>
                    ))}
                  </div>
                }>
                  <TrendCharts trend={trend} />
                </Panel>
              </div>
              <div className="grid min-w-0 items-start gap-3 md:grid-cols-2 lg:grid-cols-1">
                <PaymentSplit split={data.payment_split} total={data.collections_today} />
                <UncollectedAging aging={data.aging} amounts={data.aging_amounts} />
                <TopServices rows={data.top_services || []} />
              </div>
            </div>
          </div>
        ) : !error ? (
          <div role="status" aria-label="Loading dashboard" className="grid animate-pulse gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((n) => <div key={n} className="h-28 rounded-xl bg-slate-200" />)}
          </div>
        ) : null}
      </div>
    </Layout>
  );
}
