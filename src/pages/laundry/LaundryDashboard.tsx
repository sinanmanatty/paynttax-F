// Laundry dashboard (spec v5 section 5), rendered by the existing Dashboard page for
// LAUNDRY companies only. Staff see their own branch (backend scope).
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import Layout from "../../components/layout/Layout";
import api from "../../api/api";
import { selectCls } from "../../components/Billing/billingStyles";
import { useAuthStore } from "../../store/authStore";
import { laundryApi, type LaundryAny } from "../../services/laundry/laundryService";
import { OrdersTable } from "./LaundryOrdersPage";
import { btnPrimary, btnSecondary, cardCls } from "./LaundryCommon";
import { money, narrow } from "./laundryFormat";

const tone: Record<string, string> = {
  blue: "border-blue-200 bg-blue-50 text-blue-800",
  green: "border-green-200 bg-green-50 text-green-800",
  amber: "border-amber-200 bg-amber-50 text-amber-800",
  red: "border-red-200 bg-red-50 text-red-800",
};

function Tile({ label, value, color }: { label: string; value: string | number; color: string }) {
  return (
    <div className={`rounded-xl border p-3 shadow-sm ${tone[color]}`}>
      <div className="text-xs font-medium">{label}</div>
      <div className="mt-1 text-2xl font-bold">{value}</div>
    </div>
  );
}

export default function LaundryDashboard() {
  const navigate = useNavigate();
  const [data, setData] = useState<LaundryAny>(null);
  const [error, setError] = useState("");
  const isAdmin = useAuthStore((s) => s.role) === "admin";
  const [branches, setBranches] = useState<{ id: number; name: string }[]>([]);
  const [branchId, setBranchId] = useState<number | null>(null);

  useEffect(() => {
    if (!isAdmin) return;
    api.get("/branch").then((r) => setBranches((r.data?.data || []).map((b: LaundryAny) => ({ id: b.id, name: b.name }))))
      .catch(() => setBranches([]));
  }, [isAdmin]);

  useEffect(() => {
    laundryApi.dashboard(branchId).then(setData).catch(() => setError("Laundry dashboard could not be loaded."));
  }, [branchId]);

  return (
    <Layout>
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="mr-auto text-lg font-semibold text-[#102c57]">Laundry Dashboard</h1>
          {isAdmin && branches.length > 1 ? (
            <select className={`${narrow(selectCls)} w-48`} aria-label="Branch" value={branchId ?? ""}
              onChange={(e) => setBranchId(e.target.value ? Number(e.target.value) : null)}>
              <option value="">All branches</option>
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          ) : null}
          <button type="button" className={btnPrimary} onClick={() => navigate("/laundry/new")}>New Order</button>
          <button type="button" className={btnSecondary} onClick={() => navigate("/laundry/orders")}>Orders & Lookup</button>
          <button type="button" className={btnSecondary} onClick={() => navigate("/laundry/processing")}>Processing</button>
          <button type="button" className={btnSecondary} onClick={() => navigate("/laundry/handover")}>Ready & Handover</button>
        </div>
        {error ? <p className="text-sm text-red-600">{error}</p> : null}
        {data ? (
          <>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
              <Tile label="Orders today" value={data.orders_today} color="blue" />
              <Tile label="Pieces in" value={data.pieces_in} color="blue" />
              <Tile label="Ready for pickup" value={data.ready_for_pickup} color="green" />
              <Tile label={`Due today (${data.late} late)`} value={data.due_today} color={data.late ? "red" : "amber"} />
              <Tile label="Collections today" value={money(data.collections_today)} color="green" />
            </div>
            <div className="grid gap-3 lg:grid-cols-3">
              <div className={`${cardCls} lg:col-span-2`}>
                <div className="mb-2 text-sm font-semibold text-[#102c57]">Orders & collections (7 days)</div>
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data.trend}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                      <YAxis yAxisId="left" tick={{ fontSize: 11 }} />
                      <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Line yAxisId="left" type="monotone" dataKey="orders" stroke="#0146AD" strokeWidth={2} />
                      <Line yAxisId="right" type="monotone" dataKey="collections" stroke="#16a34a" strokeWidth={2} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <div className={`${cardCls} space-y-1 text-sm`}>
                <div className="font-semibold text-[#102c57]">Outstanding: {money(data.outstanding)}</div>
                <div className="text-xs text-slate-500">Ready & not collected (days)</div>
                {Object.entries(data.aging).map(([k, v]) => <div key={k} className="flex justify-between"><span>{k}</span><span>{String(v)}</span></div>)}
                {data.tags_not_printed ? <div className="pt-1 text-xs font-semibold text-amber-700">{data.tags_not_printed} orders: tags not printed</div> : null}
                <div className="pt-2 text-xs text-slate-500">Top services today (pieces)</div>
                {(data.top_services || []).map((s: LaundryAny) => <div key={s.service} className="flex justify-between"><span>{s.service}</span><span>{s.pieces}</span></div>)}
              </div>
            </div>
            <div className={cardCls}>
              <div className="mb-2 text-sm font-semibold text-[#102c57]">Due today / overdue</div>
              <OrdersTable rows={data.due_list || []} onOpen={(id) => navigate(`/laundry/orders/${id}`)} />
            </div>
            <div className={cardCls}>
              <div className="mb-2 text-sm font-semibold text-[#102c57]">Recent orders</div>
              <OrdersTable rows={data.recent || []} onOpen={(id) => navigate(`/laundry/orders/${id}`)} />
            </div>
          </>
        ) : !error ? <p className="text-sm text-slate-500">Loading…</p> : null}
      </div>
    </Layout>
  );
}
