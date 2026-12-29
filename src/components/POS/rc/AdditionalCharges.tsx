import { useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";

import {
  addPosCharge,
  createPosChargeType,
  getPosOrder,
  updatePosCharge,
  voidPosCharge,
  type PosChargeType,
  type PosOrder,
  type PosOrderCharge,
  type PosOrderMode,
} from "../../../services/billing/posOrderService";
import { BASIS_TEXT, rateText } from "../../../pages/billing/orderCharges";
import { useAuthStore } from "../../../store/authStore";
import { currencyMark, currencySign, formatMoney } from "../../../utils/currency";
import { moneyStep } from "../../../utils/money";
import type { ChargeTypes } from "./useChargeTypes";

export type LegacyCharge = {
  line_key: string;
  name: string;
  amount: number;
};

type Props = {
  // V2 Props
  order?: PosOrder | null;
  /** The charges of the bill on screen (chargesOnScreen); before the first KOT those the server will add by itself. */
  charges?: PosOrderCharge[];
  chargeTypes?: ChargeTypes;
  orderMode?: PosOrderMode;
  onChange?: (order: PosOrder) => void;
  ensureOrder?: () => Promise<PosOrder | null>;

  // Legacy Props
  legacyMode?: boolean;
  legacyCharges?: LegacyCharge[];
  onAddLegacyCharge?: (name: string, amount: number) => void;
  onUpdateLegacyCharge?: (lineKey: string, amount: number) => void;
  onRemoveLegacyCharge?: (lineKey: string) => void;

  // Shared
  canManage: boolean;
  defaultExpanded?: boolean;
};

type ApiError = { response?: { status?: number; data?: { detail?: unknown } } };

const errorStatus = (e: unknown) => (e as ApiError)?.response?.status;

const errorText = (e: unknown, fallback: string) => {
  const d = (e as ApiError)?.response?.data?.detail;
  if (typeof d === "string") return d;
  const msg = (d as { message?: unknown } | undefined)?.message;
  return typeof msg === "string" ? msg : fallback;
};

const taxText = (t?: PosChargeType) => {
  if (!t) return "";
  if (t.tax_exempt) return t.tax_label ?? "Exempt (configured)";
  if (!t.tax_label) return "Tax not configured";
  return `${t.tax_label}${t.tax_rate != null ? ` · ${t.tax_rate}%` : ""}${
    t.tax_inclusive == null ? "" : t.tax_inclusive ? " incl." : " excl."
  }`;
};

// The line shows the tax saved on the charge itself: the type's setup may have changed since it was added.
const chargeTaxText = (c: PosOrderCharge, t?: PosChargeType) => {
  if (c.tax_exempt) return "Exempt";
  if (c.tax_id == null) return taxText(t);
  const label = t && t.tax_id === c.tax_id && t.tax_label ? t.tax_label : "Tax";
  const rate = c.tax_rate != null ? ` · ${Number(c.tax_rate)}%` : "";
  return `${label}${rate}${c.tax_inclusive == null ? "" : c.tax_inclusive ? " incl." : " excl."}`;
};

const byPercent = (c?: { calculation?: string }) => c?.calculation === "percent";
const percentText = (c: Pick<PosOrderCharge, "percent" | "basis">) => `${rateText(c.percent)} of the food ${BASIS_TEXT[c.basis]}`;

// "Other" without an amount is free text. A type with an amount or a percentage of its own (Service Charge 10%) or a fee
// collected for others (Municipality Fee) is ready-made: it comes with its name and amount.
const isFreeText = (t: PosChargeType) =>
  t.kind === "other" && t.accounting_treatment !== "liability" && !byPercent(t) && !(Number(t.default_amount) > 0);

// The dialog opens on what is suggested for this kind of order and not on the bill yet, else on the free-text charge, and
// on a fee that belongs to someone else only when nothing else is set up.
const firstChoice = (types: PosChargeType[], mode: PosOrderMode, onBill: PosOrderCharge[]) => {
  const own = types.filter((t) => t.accounting_treatment !== "liability");
  return types.find((t) => t.suggest_modes?.includes(mode) && !onBill.some((c) => c.charge_type_id === t.id))
    ?? own.find(isFreeText) ?? own[0] ?? types[0];
};

type EditTarget = {
  idOrKey: number | string;
  name: string;
  amount: number;
  charge?: PosOrderCharge;
} | null;

const NO_TYPES: PosChargeType[] = [];
const NO_CHARGES: PosOrderCharge[] = [];

export default function AdditionalCharges({
  order = null,
  charges = order?.charges ?? NO_CHARGES,
  chargeTypes,
  orderMode = "dine_in",
  canManage,
  onChange,
  ensureOrder,
  legacyMode = false,
  legacyCharges = [],
  onAddLegacyCharge,
  onUpdateLegacyCharge,
  onRemoveLegacyCharge,
  defaultExpanded,
}: Props) {
  const types = chargeTypes?.types ?? NO_TYPES;
  // Saving a charge for later orders sets its ledger, which only the administrator may do.
  const isAdmin = useAuthStore((s) => s.role === "admin");
  const [busy, setBusy] = useState(false);
  const [isExpanded, setIsExpanded] = useState(defaultExpanded ?? false);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<EditTarget>(null);
  const [chargeName, setChargeName] = useState("");
  const [amount, setAmount] = useState("");
  const [selectedTypeId, setSelectedTypeId] = useState<number | null>(null);
  const [saveAsReusable, setSaveAsReusable] = useState(false);

  const nameInputRef = useRef<HTMLInputElement>(null);
  const selectedRef = useRef<number | null>(null);

  // Handle Escape key to close modal
  useEffect(() => {
    if (!modalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) {
        closeModal();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [modalOpen, busy]);

  // Lock body scroll and focus first input when modal opens
  useEffect(() => {
    if (!modalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const timer = setTimeout(() => {
      nameInputRef.current?.focus();
    }, 50);

    return () => {
      document.body.style.overflow = prevOverflow;
      clearTimeout(timer);
    };
  }, [modalOpen]);

  // Every active type with its tax and ledger set up can be picked at the POS.
  const configuredTypes = useMemo(
    () => types.filter((t) => t.is_active && t.configured),
    [types],
  );
  const v2Configured = configuredTypes.length > 0;
  const selectedType = useMemo(
    () => configuredTypes.find((t) => t.id === selectedTypeId),
    [configuredTypes, selectedTypeId],
  );
  const percentPicked = !editTarget && byPercent(selectedType);

  // A type set up or changed in KOT Masters shows in the next dialog, without a page reload.
  const refreshTypes = async () => {
    try {
      const fresh = (await chargeTypes?.reload()) ?? NO_TYPES;
      const usable = fresh.filter((t) => t.is_active && t.configured);
      const picked = usable.find((t) => t.id === selectedRef.current);
      const before = types.find((t) => t.id === selectedRef.current);
      if (!picked) pickType(firstChoice(usable, orderMode, onBill));
      // Only the untouched default follows a changed price; an amount the cashier typed stays.
      else if (before && Number(before.default_amount) !== Number(picked.default_amount)) {
        setAmount((now) => (Number(now) === Number(before.default_amount) && Number(picked.default_amount) > 0 ? String(Number(picked.default_amount)) : now));
      }
    } catch {
      /* keep the list on screen */
    }
  };

  const pickType = (t?: PosChargeType) => {
    selectedRef.current = t?.id ?? null;
    setSelectedTypeId(t?.id ?? null);
    if (!t) return;
    if (isFreeText(t)) {
      setChargeName("");
      setAmount("");
    } else {
      setChargeName(t.name);
      const d = Number(t.default_amount);
      setAmount(d > 0 ? String(d) : "");
    }
  };

  const typeById = useMemo(() => new Map(types.map((t) => [t.id, t])), [types]);
  // The part of a percentage that is on an earlier bill is done with; a fixed charge stays in sight, marked as billed.
  const onBill = useMemo(() => charges.filter((c) => c.status === "active"), [charges]);

  const editable = canManage && (legacyMode || !order || order.status === "draft" || order.status === "open");

  const hasCharges = legacyMode ? (legacyCharges && legacyCharges.length > 0) : onBill.length > 0;
  const chargeCount = legacyMode ? (legacyCharges?.length ?? 0) : onBill.length;

  const totalChargesNum = useMemo(() => {
    if (legacyMode) {
      return legacyCharges.reduce((sum, c) => sum + (c.amount || 0), 0);
    }
    // Charges already on an earlier bill (guest split) are not payable again.
    return onBill.reduce((sum, c) => sum + (c.billed ? 0 : parseFloat(c.amount) || 0), 0);
  }, [legacyMode, legacyCharges, onBill]);

  const totalChargesStr = `${currencySign()}${formatMoney(totalChargesNum)}`;

  const runV2 = async (fn: (o: PosOrder) => Promise<PosOrder>, done?: () => void) => {
    if (!ensureOrder || !onChange) return;
    setBusy(true);
    let target: PosOrder | null = order;
    try {
      target = target ?? (await ensureOrder());
      if (!target) {
        toast.error("This order was started without order charges. Bill it as it is; charges work on the next order");
        return;
      }
      onChange(await fn(target));
      done?.();
    } catch (e: unknown) {
      if (errorStatus(e) === 409 && target) {
        toast.error(errorText(e, "Order changed elsewhere — reloaded"));
        try {
          onChange(await getPosOrder(target.id));
        } catch {
          /* keep current view */
        }
      } else {
        toast.error(errorText(e, "Charge update failed"));
      }
    } finally {
      setBusy(false);
    }
  };

  // A charge shown before the order exists gets its row on the server together with the order.
  const onCharge = (charge: PosOrderCharge, change: (o: PosOrder, chargeId: number) => Promise<PosOrder>) => async (o: PosOrder) => {
    const row = charge.id > 0 ? charge : o.charges.find((c) => c.status === "active" && c.charge_type_id === charge.charge_type_id);
    return row ? change(o, row.id) : o;
  };

  const openAddModal = () => {
    setEditTarget(null);
    setChargeName("");
    setAmount("");
    setSelectedTypeId(null);
    setSaveAsReusable(false);
    if (!legacyMode) {
      pickType(firstChoice(configuredTypes, orderMode, onBill));
      void refreshTypes();
    }
    setModalOpen(true);
  };

  const openEditModal = (idOrKey: number | string, name: string, currentAmount: number, charge?: PosOrderCharge) => {
    setEditTarget({ idOrKey, name, amount: currentAmount, charge });
    setChargeName(name);
    setAmount(String(currentAmount));
    setModalOpen(true);
  };

  const closeModal = () => {
    if (busy) return;
    setModalOpen(false);
    setEditTarget(null);
    setChargeName("");
    setAmount("");
    setSelectedTypeId(null);
  };

  // Two steps on purpose: once the type is saved it stays picked, so a second try after a failed charge adds only the
  // charge and not a second type.
  const saveChargeType = async (name: string, like: PosChargeType): Promise<PosChargeType | null> => {
    setBusy(true);
    try {
      const created = await createPosChargeType({
        name,
        kind: "other",
        default_amount: amount.trim(),
        tax_id: like.tax_exempt ? null : like.tax_id,
        tax_exempt: like.tax_exempt,
        accounting_treatment: like.accounting_treatment,
        revenue_ledger_id: like.revenue_ledger_id,
        is_active: true,
      });
      chargeTypes?.add(created);
      setSelectedTypeId(created.id);
      selectedRef.current = created.id;
      setSaveAsReusable(false);
      toast.success(`Saved "${name}" for future orders`);
      return created;
    } catch (err: unknown) {
      toast.error(errorText(err, "Could not save new charge type"));
      return null;
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (busy) return;

    if (percentPicked && selectedType) {
      void runV2((o) => addPosCharge(o.id, selectedType.id, o.version), () => {
        setModalOpen(false);
        setIsExpanded(true);
      });
      return;
    }
    const trimmedName = chargeName.trim();
    if (!trimmedName) {
      toast.error("Charge Name is required");
      return;
    }
    const numAmount = Number(amount.trim());
    if (!(numAmount > 0)) {
      toast.error("Enter an amount greater than 0");
      return;
    }

    if (editTarget) {
      // Editing existing charge
      if (legacyMode) {
        onUpdateLegacyCharge?.(String(editTarget.idOrKey), numAmount);
        setModalOpen(false);
        setEditTarget(null);
        return;
      }
      if (!editTarget.charge) return;
      runV2(
        onCharge(editTarget.charge, (o, chargeId) => updatePosCharge(o.id, chargeId, amount.trim(), o.version, trimmedName)),
        () => {
          setModalOpen(false);
          setEditTarget(null);
        },
      );
    } else {
      // Adding new charge
      if (legacyMode) {
        onAddLegacyCharge?.(trimmedName, numAmount);
        setModalOpen(false);
        setIsExpanded(true);
        return;
      }

      if (!selectedType) {
        toast.error("Pick a configured charge type (set up in KOT Masters > Charge Types)");
        return;
      }

      const addCharge = (typeId: number) =>
        runV2(
          (o) => addPosCharge(o.id, typeId, o.version, amount.trim(), trimmedName),
          () => {
            setModalOpen(false);
            setIsExpanded(true);
          },
        );

      if (saveAsReusable && trimmedName.toLowerCase() !== selectedType.name.toLowerCase()) {
        void saveChargeType(trimmedName, selectedType).then((created) => created && addCharge(created.id));
        return;
      }

      void addCharge(selectedType.id);
    }
  };

  const handleRemove = (charge: PosOrderCharge) =>
    runV2(onCharge(charge, (o, chargeId) => voidPosCharge(o.id, chargeId, o.version, "removed at POS")));

  return (
    <div className="text-sm" data-testid="additional-charges">
      {/* Compact single row in billing summary */}
      <div className="flex items-center justify-between text-slate-600">
        <span className="flex items-center gap-1.5">
          <span>Additional Charges</span>
          {hasCharges && (
            <button
              type="button"
              onClick={() => setIsExpanded((prev) => !prev)}
              className="flex items-center gap-0.5 rounded bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-slate-700 transition hover:bg-slate-200"
              title={isExpanded ? "Hide charges" : "View charges"}
              aria-label={isExpanded ? "Collapse charges list" : "Expand charges list"}
              aria-expanded={isExpanded}
            >
              <span>({chargeCount})</span>
              <span className="text-[9px] text-slate-500">{isExpanded ? "▲" : "▼"}</span>
            </button>
          )}
          {!legacyMode && order?.status === "draft" && (
            <span className="text-[10px] text-slate-400">(draft)</span>
          )}
          {editable && (
            <button
              type="button"
              disabled={busy || (!legacyMode && !v2Configured)}
              onClick={openAddModal}
              className="rounded border border-blue-600 px-2 py-0.5 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              + Add
            </button>
          )}
        </span>
        <span className="tabular-nums font-medium text-slate-800">{totalChargesStr}</span>
      </div>

      {!legacyMode && types.length > 0 && !v2Configured && (
        <div className="my-1 rounded border border-amber-300 bg-amber-50 p-1.5 text-xs text-amber-800" role="alert">
          Additional charges need at least one active charge type with its tax and ledger set. Configure it under KOT Masters &gt; Charge Types.
        </div>
      )}

      {/* Compact list of individual charges when count is clicked / expanded */}
      {hasCharges && isExpanded && (
        <div className="mt-1 space-y-1 rounded border border-slate-200 bg-slate-50/70 p-2 text-xs">
          {legacyMode &&
            legacyCharges.map((c) => (
              <div key={c.line_key} className="flex items-center justify-between gap-2 py-0.5">
                <span className="min-w-0 truncate font-medium text-slate-800">{c.name}</span>
                <span className="flex shrink-0 items-center gap-2">
                  <span className="tabular-nums font-medium text-slate-800">
                    {currencySign()}{formatMoney(c.amount)}
                  </span>
                  {editable && (
                    <>
                      <button
                        type="button"
                        className="text-xs font-medium text-blue-600 hover:underline"
                        onClick={() => openEditModal(c.line_key, c.name, c.amount)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="text-xs font-medium text-red-600 hover:underline"
                        onClick={() => onRemoveLegacyCharge?.(c.line_key)}
                      >
                        Remove
                      </button>
                    </>
                  )}
                </span>
              </div>
            ))}

          {!legacyMode &&
            onBill.map((c) => (
              <div key={c.id} className="flex items-center justify-between gap-2 py-0.5">
                <span className="min-w-0">
                  <span className="block truncate font-medium text-slate-800">
                    {c.description || c.name}
                  </span>
                  <span className="block text-[10px] text-slate-400">
                    {byPercent(c) && `${percentText(c)} · `}
                    {chargeTaxText(c, typeById.get(c.charge_type_id))}
                    {c.accounting_treatment === "liability" && " · fee we pay on"}
                    {c.source === "auto" && " · automatic"}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <span className="tabular-nums font-medium text-slate-800">
                    {currencySign()}{formatMoney(Number(c.amount))}
                  </span>
                  {c.billed && <span className="text-[10px] font-semibold text-emerald-700">Billed</span>}
                  {editable && !c.billed && (
                    <>
                      {!byPercent(c) && (
                        <button
                          type="button"
                          disabled={busy}
                          className="text-xs font-medium text-blue-600 hover:underline"
                          onClick={() =>
                            openEditModal(
                              c.id,
                              c.description || c.name,
                              parseFloat(c.amount) || 0,
                              c,
                            )
                          }
                        >
                          Edit
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busy}
                        className="text-xs font-medium text-red-600 hover:underline"
                        onClick={() => handleRemove(c)}
                      >
                        Remove
                      </button>
                    </>
                  )}
                </span>
              </div>
            ))}
        </div>
      )}

      {/* Add / Edit Additional Charge Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="additional-charge-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget && !busy) closeModal();
          }}
        >
          <div className="w-full max-w-md mx-4 rounded-lg bg-white shadow-xl overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-gray-200 px-5 py-3.5">
              <h2 id="additional-charge-modal-title" className="text-sm font-bold text-gray-800">
                {editTarget ? "Edit Additional Charge" : "Add Additional Charge"}
              </h2>
              <button
                type="button"
                onClick={closeModal}
                disabled={busy}
                className="flex h-6 w-6 items-center justify-center rounded-full text-gray-400 transition hover:text-gray-600 disabled:opacity-50"
                aria-label="Close modal"
              >
                ✕
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSubmit} className="p-5">
              <div className="space-y-3.5">
                {!legacyMode && !editTarget && (
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-[#081b3f]">Charge Type</span>
                    <select
                      aria-label="Charge Type"
                      value={selectedTypeId ?? ""}
                      onChange={(e) =>
                        pickType(configuredTypes.find((t) => t.id === Number(e.target.value)))
                      }
                      disabled={busy}
                      className="h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-[#081b3f] outline-none focus:border-[#0146AD] focus:ring-1 focus:ring-[#0146AD] disabled:bg-slate-50"
                    >
                      {configuredTypes.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {percentPicked && selectedType && (
                  <p className="rounded bg-slate-50 p-2.5 text-xs text-slate-700">
                    {percentText(selectedType)}, without tax. The amount follows the bill.
                  </p>
                )}
                {!percentPicked && <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#081b3f]">Charge Name</span>
                  <input
                    ref={nameInputRef}
                    type="text"
                    maxLength={100}
                    placeholder="e.g. Service Charge, Delivery Fee"
                    value={chargeName}
                    onChange={(e) => setChargeName(e.target.value)}
                    // Legacy fee lines only store a new amount, so their name is read-only when editing.
                    disabled={busy || (legacyMode && editTarget !== null)}
                    className="h-9 w-full rounded-md border border-slate-300 px-3 text-sm text-[#081b3f] outline-none transition focus:border-[#0146AD] focus:ring-1 focus:ring-[#0146AD] disabled:bg-slate-50"
                    autoFocus
                  />
                </label>}

                {!percentPicked && <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#081b3f]">Amount ({currencyMark()})</span>
                  <input
                    type="number"
                    inputMode="decimal"
                    min={moneyStep()}
                    step={moneyStep()}
                    placeholder="0.00"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    disabled={busy}
                    className="h-9 w-full rounded-md border border-slate-300 px-3 text-sm text-[#081b3f] outline-none transition focus:border-[#0146AD] focus:ring-1 focus:ring-[#0146AD] disabled:bg-slate-50"
                  />
                </label>}

                {legacyMode && (
                  <p className="rounded border border-amber-300 bg-amber-50 p-2 text-xs text-amber-800">
                    This charge is billed without tax. If tax applies to it, set up charges in KOT Masters &gt; Charge Types and turn them on.
                  </p>
                )}
                {!legacyMode && !editTarget && selectedType && (
                  <div className="space-y-2 rounded bg-slate-50 p-2.5 text-xs text-slate-600">
                    <div>
                      Tax: <span className="font-medium text-slate-800">{taxText(selectedType)}</span>
                    </div>
                    {selectedType.accounting_treatment === "liability" && <div>Fee we collect and pay on. Not counted as sales.</div>}
                    {isAdmin && chargeName.trim() && chargeName.trim().toLowerCase() !== selectedType.name.toLowerCase() && (
                      <label className="flex items-start gap-2 pt-0.5 text-slate-700">
                        <input
                          type="checkbox"
                          checked={saveAsReusable}
                          onChange={(e) => setSaveAsReusable(e.target.checked)}
                          disabled={busy}
                          className="mt-0.5"
                        />
                        <span>
                          Save <strong>&ldquo;{chargeName.trim()}&rdquo;</strong> for future orders (uses {selectedType.name}&rsquo;s tax &amp; ledger)
                        </span>
                      </label>
                    )}
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              <div className="-mx-5 -mb-5 mt-5 flex justify-end gap-2.5 border-t border-slate-200 bg-slate-50 px-5 py-3 rounded-b-lg">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={busy}
                  className="h-9 rounded-md border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy || (!percentPicked && (!chargeName.trim() || !(Number(amount) > 0)))}
                  className="h-9 rounded-md bg-[#0146AD] px-6 text-sm font-bold text-white transition hover:bg-[#003f98] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busy ? "Saving..." : editTarget ? "Save Changes" : "Add Charge"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
