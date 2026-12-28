import { useEffect, useState, useCallback } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Printer, XCircle, History } from "lucide-react";
import toast from "react-hot-toast";

import Layout from "../../../components/layout/Layout";
import {
  getKotById,
  cancelKot,
  updateKotItemStatus,
  getKotAuditLog,
} from "../../../services/creations/kotMasterService";
import { useKotPrint } from "../../../hooks/useKotPrint";
import { useKotReprint } from "../../../hooks/useKotReprint";
import { useRefire } from "../../../hooks/useRefire";
import { buildKotCancelItems, buildKotReprintItems } from "../../../utils/kotTicketLines";
import { getPosSettings } from "../../../services/creations/posSettingsService";
import { shouldAutoPrintKot, toKitchenMode } from "../../../utils/kitchenMode";
import { leftForBrowser } from "../../../utils/kitchenPrint";
import { useAuthStore } from "../../../store/authStore";
import { hasPermission } from "../../../utils/permissionAliases";
import KotCancellationModal from "../../../components/POS/rc/KotCancellationModal";
import UndoRefireModal from "../../../components/POS/rc/UndoRefireModal";
import { canRefire, isRefirable, type KotRefire } from "../../../utils/kotRefire";
import { currencyCode, formatMoney } from "../../../utils/currency";

export default function KotDetailPage() {
  const navigate = useNavigate();
  const { kotId } = useParams();

  const { printKot, printCancellation, printRefire } = useKotPrint();
  const reprint = useKotReprint(printKot);
  const [kot, setKot] = useState<any>(null);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Authorization check for KOT_MASTERS
  const role = useAuthStore((s) => s.role);
  const staffRole = useAuthStore((s) => s.staffRole);
  const permissions = useAuthStore((s) => s.permissions);
  const canManage = canRefire(role, staffRole, hasPermission(permissions, "KOT_MASTERS"));

  // Cancellation modal state
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<
    | { type: "kot" }
    | { type: "item"; item: any }
    | null
  >(null);
  const [cancelLoading, setCancelLoading] = useState(false);

  const loadData = useCallback(() => {
    if (!kotId) return;
    setLoading(true);

    Promise.allSettled([
      getKotById(Number(kotId)),
      getKotAuditLog(Number(kotId)),
    ])
      .then(([kotRes, auditRes]) => {
        if (kotRes.status === "fulfilled") {
          setKot(kotRes.value?.data?.data ?? null);
        } else {
          toast.error("Failed to load KOT");
          setKot(null);
        }

        if (auditRes.status === "fulfilled") {
          setAuditLogs(auditRes.value?.data?.data ?? []);
        } else {
          setAuditLogs([]);
        }
      })
      .finally(() => setLoading(false));
  }, [kotId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const { dialog: refireDialog, openRefire, undoRefire, busy: refireBusy } = useRefire(printRefire, loadData);
  const [undoTarget, setUndoTarget] = useState<KotRefire | null>(null);
  const refires: KotRefire[] = kot?.refires ?? [];

  const handleConfirmCancel = async (reason: string) => {
    if (!cancelTarget || !kot) return;
    setCancelLoading(true);
    try {
      const itemId = cancelTarget.type === "item" ? cancelTarget.item.id : undefined;
      let res: any;
      if (cancelTarget.type === "kot") {
        res = await cancelKot(kot.id, { reason }, true);
        toast.success(`KOT ${kot.kot_no} cancelled successfully`);
      } else if (cancelTarget.type === "item") {
        res = await updateKotItemStatus(kot.id, cancelTarget.item.id, "cancelled", { reason }, true);
        toast.success(`Item "${cancelTarget.item.product_name}" voided successfully`);
      }
      setCancelModalOpen(false);
      setCancelTarget(null);
      loadData();
      const left = leftForBrowser(buildKotCancelItems(res.data?.data, itemId), res.data?.data);
      if (left.length === 0) return; // the outlet's print PC prints it, or no kitchen ever saw it
      const mode = await getPosSettings().then((r) => toKitchenMode(r.data?.data?.kitchen_mode)).catch(() => null);
      if (mode === null) toast.error("Cancelled, but the kitchen slip was not printed. Please tell the kitchen.");
      else if (shouldAutoPrintKot(mode)) {
        printCancellation([{ kot: res.data?.data, items: left }], reason);
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || err?.message || "Cancellation failed");
    } finally {
      setCancelLoading(false);
    }
  };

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
                  // Same lines as the POS reprint: this KOT's kitchen lines only (no cancelled or direct-service lines).
                  onClick={() => void reprint(kot.id, { ...kot, items: buildKotReprintItems(kot) })}
                  className="flex h-9 items-center gap-2 rounded-md bg-[#087bc1] px-4 text-sm font-semibold text-white hover:bg-[#066aa7]"
                >
                  <Printer size={16} />
                  Print KOT
                </button>
              )}

              {canManage && kot && !kot.is_cancelled && kot.billing_state !== "fully_billed" && (
                <button
                  type="button"
                  onClick={() => {
                    setCancelTarget({ type: "kot" });
                    setCancelModalOpen(true);
                  }}
                  className="flex h-9 items-center gap-2 rounded-md border border-red-300 bg-red-50 px-4 text-sm font-semibold text-red-700 hover:bg-red-100"
                  title="Cancel this KOT (Requires Manager Authorization)"
                >
                  <XCircle size={16} />
                  Cancel KOT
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
                    value={`${currencyCode()} ${formatMoney(Number(kot.sub_total || 0))}`}
                  />

                  <Info
                    label="Tax Amount"
                    value={`${currencyCode()} ${formatMoney(Number(kot.tax_amount || 0))}`}
                  />

                  <Info
                    label="Grand Total"
                    value={`${currencyCode()} ${formatMoney(Number(kot.grand_total || 0))}`}
                  />
                </div>
              </div>

              {/* Items */}
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="rt-cards w-full min-w-[640px] text-sm">
                  <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Item</th>
                      <th className="px-4 py-3 text-right">Qty</th>
                      <th className="px-4 py-3 text-right">Rate</th>
                      <th className="px-4 py-3 text-right">Tax</th>
                      <th className="px-4 py-3 text-right">Total</th>
                      <th className="px-4 py-3 text-center">Status</th>
                      <th className="px-4 py-3 text-center">Action</th>
                    </tr>
                  </thead>

                  <tbody>
                    {(kot.items || []).length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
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
                            <div className="flex items-center gap-2">
                              <span className={item.line_status === "cancelled" ? "line-through text-slate-400" : ""}>
                                {item.product_name || "Item"}
                              </span>
                              {item.bundle_name && (
                                <span className="rounded bg-orange-100 px-1.5 py-0.5 text-[10px] font-bold text-orange-700">
                                  Combo: {item.bundle_name}
                                </span>
                              )}
                            </div>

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
                            {formatMoney(Number(item.rate || 0))}
                          </td>

                          <td className="px-4 py-3 text-right">
                            {formatMoney(Number(item.tax_amt || 0))}
                          </td>

                          <td className="px-4 py-3 text-right font-semibold">
                            {formatMoney(Number(item.total || 0))}
                          </td>

                          <td className="px-4 py-3 text-center">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase ${
                                item.line_status === "cancelled"
                                  ? "bg-red-100 text-red-700"
                                  : item.line_status === "completed"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : item.line_status === "in_progress"
                                  ? "bg-amber-100 text-amber-800"
                                  : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {item.line_status === "cancelled" ? "VOID" : item.line_status || "PENDING"}
                            </span>
                          </td>

                          <td className="px-4 py-3 text-center">
                            {canManage && isRefirable(kot) && item.line_status !== "cancelled" && (
                              <button
                                type="button"
                                onClick={() => openRefire(kot, item)}
                                className="mr-1.5 rounded border border-orange-300 px-2 py-0.5 text-xs font-semibold text-orange-700 hover:bg-orange-50"
                                title="Cook this dish again at the restaurant's cost"
                              >
                                Refire
                              </button>
                            )}
                            {canManage && !kot.is_cancelled && item.line_status !== "cancelled" && (Number(item.billed_qty || 0) === 0) ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setCancelTarget({ type: "item", item });
                                  setCancelModalOpen(true);
                                }}
                                className="rounded border border-red-200 px-2 py-0.5 text-xs font-semibold text-red-600 hover:bg-red-50 hover:text-red-700"
                                title="Void this item (Requires Manager Authorization)"
                              >
                                Void
                              </button>
                            ) : (
                              <span className="text-xs text-slate-400">-</span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {refires.length > 0 && (
                <div className="mt-5 rounded-xl border border-orange-200 bg-orange-50/40 p-4">
                  <h2 className="mb-3 text-sm font-bold uppercase text-orange-800">Refires</h2>
                  <ul className="space-y-2 text-sm">
                    {refires.map((r) => (
                      <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-orange-100 bg-white px-3 py-2">
                        <div className="min-w-0">
                          <span className={r.status === "cancelled" ? "font-semibold text-slate-400 line-through" : "font-semibold text-slate-800"}>
                            {r.refire_no}: {r.qty}× {r.product_name}
                          </span>{" "}
                          <span className="text-slate-600">
                            {r.reason}{r.note ? `, ${r.note}` : ""}
                          </span>
                          <div className="text-xs text-slate-500">
                            Approved by {r.approved_by || "-"}, {formatDate(r.created_at)}
                            {r.status === "cancelled" && `. Undone by ${r.cancelled_by || "-"}: ${r.cancel_reason || "-"}`}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold uppercase text-slate-600">
                            {r.status === "pending" ? "In kitchen" : r.status === "cancelled" ? "Undone" : r.completed_at ? "Ready" : "Sent"}
                          </span>
                          {canManage && r.status !== "cancelled" && !r.completed_at && (
                            <button
                              type="button"
                              onClick={() => setUndoTarget(r)}
                              className="rounded border border-slate-300 px-2 py-0.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                            >
                              Undo
                            </button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {kot.narration && (
                <div className="mt-5 rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-600">
                  <span className="font-semibold text-slate-800">
                    Narration / Note:{" "}
                  </span>
                  {kot.narration}
                </div>
              )}

              {/* Audit Trail Section */}
              <div className="mt-6 rounded-xl border border-slate-200 bg-white p-4">
                <div className="mb-3 flex items-center gap-2 text-sm font-bold uppercase text-slate-700">
                  <History size={16} />
                  <span>KOT Audit & Lifecycle Trail</span>
                </div>
                {auditLogs.length === 0 ? (
                  <p className="text-xs text-slate-400">No audit logs recorded for this ticket.</p>
                ) : (
                  <div className="overflow-x-auto rounded border border-slate-100">
                    <table className="rt-cards w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-500 uppercase">
                        <tr>
                          <th className="px-3 py-2">Action</th>
                          <th className="px-3 py-2">Actor</th>
                          <th className="px-3 py-2">Transition / Target</th>
                          <th className="px-3 py-2">Reason</th>
                          <th className="px-3 py-2 text-right">Timestamp</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {auditLogs.map((log) => (
                          <tr key={log.id} className="hover:bg-slate-50">
                            <td className="px-3 py-2 font-semibold uppercase text-slate-700">
                              {log.action}
                            </td>
                            <td className="px-3 py-2 text-slate-600">
                              {log.meta?.approved_by || log.actor_name || (log.actor_id ? `User #${log.actor_id}` : "System")}
                            </td>
                            <td className="px-3 py-2 text-slate-600">
                              {log.from_status || log.to_status ? (
                                <span>{log.from_status || "none"} → {log.to_status || "none"}</span>
                              ) : ["table_transfer", "table_merge"].includes(log.action) && (log.meta?.from_table_name || log.meta?.to_table_name) ? (
                                <span>Table: {log.meta.from_table_name || `#${log.meta.from_table_id}`} → {log.meta.to_table_name || `#${log.meta.to_table_id}`}</span>
                              ) : log.action === "kitchen_slip" ? (
                                <span>{log.meta?.kitchen || "Kitchen"}: {log.meta?.done}</span>
                              ) : log.meta?.product_name ? (
                                <span>Item: {log.meta.product_name}</span>
                              ) : log.meta?.status_at_cancel ? (
                                <span>Status was {log.meta.status_at_cancel}</span>
                              ) : "-"}
                            </td>
                            <td className="px-3 py-2 font-medium text-red-600">
                              {log.meta?.reason || log.meta?.problem || "-"}
                            </td>
                            <td className="px-3 py-2 text-right text-slate-400">
                              {log.created_at ? formatDate(log.created_at) : "-"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Cancellation Modal */}
        <KotCancellationModal
          open={cancelModalOpen}
          onClose={() => {
            setCancelModalOpen(false);
            setCancelTarget(null);
          }}
          title={cancelTarget?.type === "item" ? "Void KOT Item" : "Cancel KOT Ticket"}
          targetDescription={
            cancelTarget?.type === "item"
              ? `${cancelTarget.item.qty}x ${cancelTarget.item.product_name}`
              : kot?.kot_no || "KOT"
          }
          isItemVoid={cancelTarget?.type === "item"}
          onConfirm={handleConfirmCancel}
          confirmLoading={cancelLoading}
        />
        {refireDialog}
        {undoTarget && (
          <UndoRefireModal
            refire={undoTarget}
            busy={refireBusy}
            onClose={() => setUndoTarget(null)}
            onConfirm={async (reason) => {
              await undoRefire(kot, undoTarget, reason);
              setUndoTarget(null);
            }}
          />
        )}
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
