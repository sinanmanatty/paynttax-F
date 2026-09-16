import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Printer } from "lucide-react";
import toast from "react-hot-toast";

import Layout from "../../../components/layout/Layout";
import { getKotById } from "../../../services/creations/kotMasterService";
import { printKotTicket } from "../../../utils/kotPrint";

export default function KotDetailPage() {
  const navigate = useNavigate();
  const { kotId } = useParams();

  const [kot, setKot] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!kotId) return;

    setLoading(true);

    getKotById(Number(kotId))
      .then((res) => {
        setKot(res?.data?.data ?? null);
      })
      .catch((error) => {
        toast.error(error?.response?.data?.detail || "Failed to load KOT");
        setKot(null);
      })
      .finally(() => setLoading(false));
  }, [kotId]);

  const tableText = kot
    ? [kot.floor_name, kot.section_name, kot.table_name || kot.table_no]
        .filter(Boolean)
        .join(" / ")
    : "-";

  return (
    <Layout>
      <div className="p-3">
        <section className="rounded-xl bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => navigate("/kot-masters/kot-list")}
                className="flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50"
                title="Back"
              >
                <ArrowLeft size={18} />
              </button>

              <div>
                <h1 className="text-lg font-bold text-[#0f2440]">
                  {kot?.kot_no || "KOT Details"}
                </h1>
                <p className="text-sm text-slate-500">
                  View kitchen order ticket details.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {kot && (
                <button
                  type="button"
                  onClick={() => printKotTicket(kot)}
                  className="flex h-9 items-center gap-2 rounded-md bg-[#087bc1] px-4 text-sm font-semibold text-white hover:bg-[#066aa7]"
                >
                  <Printer size={16} />
                  Print KOT
                </button>
              )}

              {kot?.status && (
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold uppercase text-slate-600">
                  {kot.status}
                </span>
              )}

              {kot?.is_cancelled && (
                <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-semibold uppercase text-red-700">
                  Cancelled
                </span>
              )}
            </div>
          </div>

          {loading ? (
            <div className="flex min-h-[380px] items-center justify-center text-sm text-slate-500">
              Loading KOT...
            </div>
          ) : !kot ? (
            <div className="flex min-h-[380px] items-center justify-center text-sm text-slate-500">
              KOT not found
            </div>
          ) : (
            <div className="p-5">
              {/* Customer + Employee Details */}
              <div className="mb-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <h2 className="mb-4 text-sm font-bold uppercase text-slate-600">
                  Customer & Employee Details
                </h2>

                <div className="grid grid-cols-1 gap-4 text-sm md:grid-cols-4">
                  <Info
                    label="Customer"
                    value={kot.customer_name || "Cash Sale"}
                  />

                  <Info label="Phone" value={kot.phone || "-"} />

                  <Info label="Email" value={kot.email || "-"} />

                  <Info
                    label="Employee / Waiter"
                    value={kot.employee_name || "-"}
                  />
                </div>
              </div>

              {/* KOT Details */}
              <div className="mb-5 rounded-xl border border-slate-200 bg-white p-4">
                <h2 className="mb-4 text-sm font-bold uppercase text-slate-600">
                  KOT Details
                </h2>

                <div className="grid grid-cols-1 gap-4 text-sm md:grid-cols-4">
                  <Info label="KOT No" value={kot.kot_no || "-"} />

                  <Info label="Date" value={formatDate(kot.kot_date)} />

                  <Info
                    label="Order Type"
                    value={kot.order_type_name || "-"}
                  />

                  <Info label="Status" value={kot.status || "-"} />

                  <Info
                    label="Billing"
                    value={formatBillingState(kot.billing_state)}
                  />

                  <Info label="Floor / Section / Table" value={tableText || "-"} />

                  <Info
                    label="Sub Total"
                    value={`INR ${Number(kot.sub_total || 0).toFixed(2)}`}
                  />

                  <Info
                    label="Tax Amount"
                    value={`INR ${Number(kot.tax_amount || 0).toFixed(2)}`}
                  />

                  <Info
                    label="Grand Total"
                    value={`INR ${Number(kot.grand_total || 0).toFixed(2)}`}
                  />
                </div>
              </div>

              {/* Items */}
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full min-w-[560px] text-sm">
                  <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Item</th>
                      <th className="px-4 py-3 text-right">Qty</th>
                      <th className="px-4 py-3 text-right">Rate</th>
                      <th className="px-4 py-3 text-right">Tax</th>
                      <th className="px-4 py-3 text-right">Total</th>
                    </tr>
                  </thead>

                  <tbody>
                    {(kot.items || []).length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-4 py-6 text-center text-slate-400"
                        >
                          No items found
                        </td>
                      </tr>
                    ) : (
                      (kot.items || []).map((item: any, index: number) => (
                        <tr
                          key={item.id ?? index}
                          className="border-t border-slate-100"
                        >
                          <td className="px-4 py-3 font-medium text-slate-800">
                            <div>{item.product_name || "Item"}</div>

                            {item.product_code && (
                              <div className="mt-1 text-xs font-normal text-slate-400">
                                Code: {item.product_code}
                              </div>
                            )}
                          </td>

                          <td className="px-4 py-3 text-right">
                            {item.qty} {item.unit || ""}
                          </td>

                          <td className="px-4 py-3 text-right">
                            {Number(item.rate || 0).toFixed(2)}
                          </td>

                          <td className="px-4 py-3 text-right">
                            {Number(item.tax_amt || 0).toFixed(2)}
                          </td>

                          <td className="px-4 py-3 text-right font-semibold">
                            {Number(item.total || 0).toFixed(2)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {kot.narration && (
                <div className="mt-5 rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-600">
                  <span className="font-semibold text-slate-800">
                    Narration / Note:{" "}
                  </span>
                  {kot.narration}
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </Layout>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3">
      <div className="text-xs font-semibold uppercase text-slate-400">
        {label}
      </div>
      <div className="mt-1 font-semibold text-slate-800">{value || "-"}</div>
    </div>
  );
}

function formatBillingState(value?: string | null) {
  switch (value) {
    case "fully_billed":
      return "Fully Billed";
    case "partially_billed":
      return "Partially Billed";
    case "not_billed":
      return "Not Billed";
    default:
      return "-";
  }
}

function formatDate(value?: string) {
  if (!value) return "-";

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? value : date.toLocaleString("en-IN");
}