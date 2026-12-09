// Widgets of the Laundry dashboard. Display only: every number comes from /laundry/dashboard.
import type { ReactNode } from "react";
import { AlertCircle, ArrowDownRight, ArrowUpRight, CheckCheck, Clock, Minus, PackageCheck, Shirt, Truck, type LucideIcon } from "lucide-react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { LaundryAny } from "../../services/laundry/laundryService";
import { Empty, StatusBadge, cardCls, tdCls, thCls } from "./LaundryCommon";
import { dayLabel, dayTime, lateBy, money, plural } from "./laundryFormat";

const BRAND = "#0146AD";

export function Panel({ title, aside, children, className = "" }: {
  title: string; aside?: ReactNode; children: ReactNode; className?: string;
}) {
  return (
    <section className={`${cardCls} min-w-0 ${className}`} aria-label={title}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-[#102c57]">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2 || !values.some(Boolean)) return null;
  const max = Math.max(...values);
  const points = values.map((v, i) => `${(i / (values.length - 1)) * 100},${26 - (v / max) * 24}`).join(" ");
  return (
    <svg viewBox="0 0 100 28" preserveAspectRatio="none" className="h-8 w-20 shrink-0" aria-hidden="true">
      <polyline points={points} fill="none" stroke={BRAND} strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

// Today (so far) against the whole of yesterday.
function Change({ current, previous, format }: { current: number; previous: number; format: (v: number) => string }) {
  const up = current > previous;
  const same = current === previous;
  const Icon = same ? Minus : up ? ArrowUpRight : ArrowDownRight;
  const tone = same ? "text-slate-500" : up ? "text-green-700" : "text-red-700";
  return (
    <div className="flex items-center gap-1 text-xs text-slate-500">
      <span className={`inline-flex items-center font-semibold ${tone}`}>
        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="sr-only">{same ? "same" : up ? "up" : "down"}</span>
        {same ? "" : format(Math.abs(current - previous))}
      </span>
      <span>vs {format(previous)} yesterday</span>
    </div>
  );
}

export function KpiCard({ label, value, icon: Icon, previous, current, format = String, spark, hint }: {
  label: string; value: string | number; icon: LucideIcon; current?: number; previous?: number;
  format?: (v: number) => string; spark?: number[]; hint?: string;
}) {
  return (
    <div className={`${cardCls} min-w-0`}>
      <div className="flex items-center gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-[#0146AD]">
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</span>
      </div>
      <div className="mt-2 flex items-end justify-between gap-2">
        <div className="min-w-0 break-words text-2xl font-bold text-[#102c57]">{value}</div>
        {spark ? <Sparkline values={spark} /> : null}
      </div>
      <div className="mt-1 min-h-4">
        {previous !== undefined && current !== undefined
          ? <Change current={current} previous={previous} format={format} /> : null}
        {hint || previous === undefined || current === undefined ? <div className="text-xs text-slate-500">{hint}</div> : null}
      </div>
    </div>
  );
}

export type QueueTab = "overdue" | "due" | "ready" | "recent";

export function StageStrip({ stages, onOpen, onLate }: {
  stages: LaundryAny; onOpen: (path: string) => void; onLate: () => void;
}) {
  const late = Number(stages.late || 0);
  const items = [
    { label: "In processing", value: stages.processing, icon: Shirt, tone: "text-blue-700 bg-blue-50", go: () => onOpen("/laundry/new?view=orders&tab=process") },
    { label: "Fully ready", value: stages.ready, icon: PackageCheck, tone: "text-green-700 bg-green-50", go: () => onOpen("/laundry/new?view=orders&tab=ready") },
    { label: "Part delivered", value: stages.partially_delivered, icon: Truck, tone: "text-amber-700 bg-amber-50", go: () => onOpen("/laundry/new?view=orders&tab=all") },
    { label: "Handed over today", value: stages.handed_over_today, icon: CheckCheck, tone: "text-slate-600 bg-slate-100", go: () => onOpen("/laundry/new?view=orders&tab=done") },
    { label: "Late", value: late, icon: late ? AlertCircle : Clock, tone: late ? "text-red-700 bg-red-50" : "text-slate-600 bg-slate-100", go: onLate },
  ];
  return (
    <section className={`${cardCls} grid grid-cols-2 gap-2 md:grid-cols-5`} aria-label="Order stages">
      {items.map(({ label, value, icon: Icon, tone, go }) => (
        <button key={label} type="button" onClick={go}
          className="flex min-w-0 items-center gap-3 rounded-lg border border-slate-200 px-3 py-2 text-left hover:border-[#0146AD] hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-[#0146AD]">
          <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${tone}`}>
            <Icon className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block text-xl font-bold leading-6 text-[#102c57]">{value ?? 0}</span>
            <span className="block text-xs text-slate-500">{label}</span>
          </span>
        </button>
      ))}
    </section>
  );
}

const QUEUE: { key: QueueTab; label: string; list: string; count?: string; empty: string; all: string }[] = [
  { key: "overdue", label: "Overdue", list: "overdue_list", count: "late", empty: "No overdue orders.", all: "/laundry/new?view=orders&tab=process" },
  { key: "due", label: "Due today", list: "due_today_list", count: "due_today", empty: "Nothing else is waiting to be ready today.", all: "/laundry/new?view=orders&tab=process" },
  { key: "ready", label: "Ready for pickup", list: "ready_list", count: "ready_for_pickup", empty: "No orders are waiting for pickup.", all: "/laundry/new?view=orders&tab=ready" },
  { key: "recent", label: "Recent", list: "recent", empty: "No orders yet. Use New Order to take the first one.", all: "/laundry/new?view=orders&tab=all" },
];

const dueText = (order: LaundryAny, now: string) => {
  const late = order.overdue ? lateBy(order.promised_at_local, now) : "";
  return (
    <>
      <div className="whitespace-nowrap">{dayTime(order.promised_at_local)}</div>
      {late ? <div className="text-[11px] font-semibold text-red-700">{late}</div> : null}
    </>
  );
};

export function WorkQueue({ data, tab, onTab, onOpen, onViewAll }: {
  data: LaundryAny; tab: QueueTab; onTab: (tab: QueueTab) => void;
  onOpen: (id: number) => void; onViewAll: (path: string) => void;
}) {
  const active = QUEUE.find((q) => q.key === tab) ?? QUEUE[0];
  const rows: LaundryAny[] = data[active.list] || [];
  const total = active.count ? Number(data[active.count] || 0) : rows.length;
  const name = (o: LaundryAny) => (o.token_display ? `Token ${o.token_display}` : o.order_no);
  return (
    <section className={`${cardCls} flex min-w-0 flex-col`} aria-label="Work queue">
      <div className="mb-3 flex flex-wrap items-center gap-1 border-b border-slate-200" role="tablist" aria-label="Work queue">
        {QUEUE.map((q) => (
          <button key={q.key} type="button" role="tab" aria-selected={q.key === active.key} onClick={() => onTab(q.key)}
            className={`-mb-px inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-semibold ${q.key === active.key
              ? "border-[#0146AD] text-[#0146AD]" : "border-transparent text-slate-500 hover:text-[#102c57]"}`}>
            {q.label}
            {q.count ? (
              <span className={`rounded-full px-1.5 text-[11px] ${q.key === "overdue" && Number(data[q.count]) > 0
                ? "bg-red-100 text-red-700" : "bg-slate-100 text-slate-600"}`}>{data[q.count] ?? 0}</span>
            ) : null}
          </button>
        ))}
        <button type="button" className="ml-auto px-2 py-2 text-xs font-semibold text-[#0146AD] hover:underline"
          onClick={() => onViewAll(active.all)}>View all</button>
      </div>
      {!rows.length ? <Empty>{active.empty}</Empty> : (
        <>
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full">
              <thead>
                <tr>
                  <th className={thCls}>Order</th><th className={thCls}>Customer</th><th className={thCls}>Pieces ready</th>
                  <th className={thCls}>Due</th><th className={thCls}>Status</th><th className={`${thCls} !text-right`}>Balance</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((o) => (
                  <tr key={o.id} className="cursor-pointer hover:bg-slate-50" onClick={() => onOpen(o.id)}>
                    <td className={tdCls}>
                      <button type="button" className="whitespace-nowrap font-bold text-[#102c57] hover:underline">{name(o)}</button>
                      {o.token_display ? <div className="text-[11px] text-slate-400">{o.order_no}</div> : null}
                    </td>
                    <td className={tdCls}>{o.customer_name}<div className="text-[11px] text-slate-400">{o.customer_mobile}</div></td>
                    <td className={tdCls}>
                      {o.pieces_total - o.pieces_delivered > 0 ? (
                        <>
                          <div className="text-xs">{o.pieces_ready} of {o.pieces_total - o.pieces_delivered}</div>
                          <div className="mt-1 h-1.5 w-20 rounded-full bg-slate-100">
                            <div className="h-full rounded-full bg-green-600"
                              style={{ width: `${(o.pieces_ready / Math.max(1, o.pieces_total - o.pieces_delivered)) * 100}%` }} />
                          </div>
                        </>
                      ) : <div className="text-xs text-slate-500">{o.pieces_total} delivered</div>}
                    </td>
                    <td className={tdCls}>{dueText(o, data.now_local)}</td>
                    <td className={tdCls}><StatusBadge status={o.status} /></td>
                    <td className={`${tdCls} text-right font-semibold`}>{o.balance === undefined ? "-" : money(o.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="space-y-2 sm:hidden">
            {rows.map((o) => (
              <li key={o.id}>
                <button type="button" onClick={() => onOpen(o.id)} className="w-full rounded-lg border border-slate-200 p-2 text-left">
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#102c57]">{name(o)}</span><StatusBadge status={o.status} />
                  </span>
                  <span className="mt-1 flex justify-between gap-2 text-sm">
                    <span className="truncate">{o.customer_name}</span>
                    <span className="font-semibold">{o.balance === undefined ? "-" : money(o.balance)}</span>
                  </span>
                  <span className="mt-1 block text-xs text-slate-500">{dueText(o, data.now_local)}</span>
                </button>
              </li>
            ))}
          </ul>
          {total > rows.length ? <p className="mt-2 text-xs text-slate-400">Showing {rows.length} of {total}</p> : null}
        </>
      )}
    </section>
  );
}

function BarRow({ label, value, share, tone = "bg-[#0146AD]" }: { label: ReactNode; value: ReactNode; share: number; tone?: string }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="min-w-0 truncate text-slate-600">{label}</span>
        <span className="whitespace-nowrap font-semibold text-[#102c57]">{value}</span>
      </div>
      <div className="mt-1 h-1.5 rounded-full bg-slate-100">
        <div className={`h-full rounded-full ${tone}`} style={{ width: `${Math.min(100, Math.max(0, share * 100))}%` }} />
      </div>
    </div>
  );
}

const MODES: [string, string][] = [["CASH", "Cash"], ["UPI", "UPI"], ["CARD", "Card"], ["BANK", "Bank transfer"], ["OTHER", "Other"]];

export function PaymentSplit({ split, total }: { split: Record<string, number>; total: number }) {
  return (
    <Panel title="Today's collections" aside={<span className="text-sm font-bold text-[#102c57]">{money(total)}</span>}>
      <div className="space-y-3">
        {MODES.filter(([code]) => code !== "OTHER" || split[code]).map(([code, label]) => (
          <BarRow key={code} label={label} value={money(split[code])} share={total ? (split[code] || 0) / total : 0} />
        ))}
      </div>
    </Panel>
  );
}

const AGE_TONE: Record<string, string> = { "0-7": "bg-[#0146AD]", "8-15": "bg-amber-500", "16-30": "bg-amber-600", "30+": "bg-red-600" };

export function UncollectedAging({ aging, amounts }: { aging: Record<string, number>; amounts?: Record<string, number> }) {
  const total = Object.values(aging).reduce((sum, n) => sum + Number(n), 0);
  return (
    <Panel title="Ready, not collected" aside={<span className="text-xs text-slate-500">{plural(total, "order")}</span>}>
      {total ? (
        <div className="space-y-3">
          {Object.keys(AGE_TONE).map((key) => (
            <BarRow key={key} label={`${key} days · ${plural(aging[key] || 0, "order")}`} value={amounts ? `${money(amounts[key])} due` : ""}
              share={(aging[key] || 0) / total} tone={AGE_TONE[key]} />
          ))}
        </div>
      ) : <Empty>Nothing is waiting for collection.</Empty>}
    </Panel>
  );
}

export function TopServices({ rows }: { rows: { service: string; pieces: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.pieces));
  return (
    <Panel title="Top services today">
      {rows.length ? (
        <div className="space-y-3">
          {rows.map((r) => <BarRow key={r.service} label={r.service} value={`${r.pieces} pcs`} share={r.pieces / max} />)}
        </div>
      ) : <Empty>No pieces received today.</Empty>}
    </Panel>
  );
}

const axis = { tick: { fontSize: 11, fill: "#64748b" }, tickLine: false, axisLine: false } as const;

// Two charts with one axis each: money and order counts never share a scale.
export function TrendCharts({ trend, showMoney = true }: { trend: LaundryAny[]; showMoney?: boolean }) {
  const sum = (key: string) => trend.reduce((total, day) => total + Number(day[key] || 0), 0);
  const collections = sum("collections");
  const count = sum("orders");
  const chart = (title: string, total: string, hasData: boolean, children: React.ReactElement) => (
    <div className="min-w-0">
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</h3>
        <span className="text-sm font-bold text-[#102c57]">{total}</span>
      </div>
      <div className="h-52">
        {hasData
          ? <ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer>
          : <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-slate-300 text-sm text-slate-500">No data in this period.</div>}
      </div>
    </div>
  );
  return (
    <div className={`grid gap-4 ${showMoney ? "md:grid-cols-2" : ""}`}>
      {showMoney && chart("Collections", money(collections), collections !== 0, (
        <AreaChart data={trend} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="#e2e8f0" />
          <XAxis dataKey="date" tickFormatter={dayLabel} minTickGap={16} {...axis} />
          <YAxis width={48} {...axis} />
          <Tooltip labelFormatter={(label) => dayLabel(String(label))} formatter={(value) => [money(value), "Collections"]} />
          <Area type="monotone" dataKey="collections" stroke={BRAND} strokeWidth={2} fill={BRAND} fillOpacity={0.12} />
        </AreaChart>
      ))}
      {chart("Orders received", String(count), count > 0, (
        <BarChart data={trend} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="#e2e8f0" />
          <XAxis dataKey="date" tickFormatter={dayLabel} minTickGap={16} {...axis} />
          <YAxis width={32} allowDecimals={false} {...axis} />
          <Tooltip labelFormatter={(label) => dayLabel(String(label))} formatter={(value) => [String(value), "Orders"]} cursor={{ fill: "#f1f5f9" }} />
          <Bar dataKey="orders" fill={BRAND} radius={[4, 4, 0, 0]} maxBarSize={28} />
        </BarChart>
      ))}
    </div>
  );
}
