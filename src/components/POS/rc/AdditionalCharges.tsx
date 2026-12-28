import { useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";

import {
  addPosCharge,
  createPosChargeType,
  getPosOrder,
  listPosChargeTypes,
  updatePosCharge,
  voidPosCharge,
  type PosChargeType,
  type PosOrder,
  type PosOrderCharge,
  type PosOrderMode,
} from "../../../services/billing/posOrderService";
import { currencyMark, currencySign, formatMoney } from "../../../utils/currency";
import { moneyStep } from "../../../utils/money";

export type LegacyCharge = {
  line_key: string;
  name: string;
  amount: number;
};

type Props = {
  // V2 Props
  order?: PosOrder | null;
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

// "Other" without an amount is free text. A type with an amount of its own (Service Charge 10.00) or a fee collected for
// others (Municipality Fee) is ready-made: it comes with its name and amount.
const isFreeText = (t: PosChargeType) =>
  t.kind === "other" && t.accounting_treatment !== "liability" && !(Number(t.default_amount) > 0);

// The dialog opens on the free-text charge, and on a fee that belongs to someone else only when nothing else is set up.
const firstChoice = (types: PosChargeType[]) => {
  const own = types.filter((t) => t.accounting_treatment !== "liability");
  return own.find(isFreeText) ?? own[0] ?? types[0];
};

type EditTarget = {
  idOrKey: number | string;
  name: string;
  amount: number;
} | null;

export default function AdditionalCharges({
  order = null,
  orderMode: _orderMode = "dine_in",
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
  const [types, setTypes] = useState<PosChargeType[]>([]);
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

  useEffect(() => {
    if (legacyMode) return;
    listPosChargeTypes()
      .then(setTypes)
      .catch(() => setTypes([]));
    // "+ Add" is off while no type is ready, so types set up in another tab are read when the cashier comes back.
    const reload = () => void listPosChargeTypes().then(setTypes).catch(() => undefined);
    window.addEventListener("focus", reload);
    return () => window.removeEventListener("focus", reload);
  }, [legacyMode]);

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

  // A type set up or changed in KOT Masters shows in the next dialog, without a page reload.
  const refreshTypes = async () => {
    try {
      const fresh = await listPosChargeTypes();
      setTypes(fresh);
      const usable = fresh.filter((t) => t.is_active && t.configured);
      const picked = usable.find((t) => t.id === selectedRef.current);
      const before = types.find((t) => t.id === selectedRef.current);
      if (!picked) pickType(firstChoice(usable));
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
  const activeV2 = useMemo(
    () => (order?.charges ?? []).filter((c) => c.status === "active"),
    [order?.charges],
  );

  const editable = canManage && (legacyMode || !order || order.status === "draft" || order.status === "open");

  const hasCharges = legacyMode ? (legacyCharges && legacyCharges.length > 0) : activeV2.length > 0;
  const chargeCount = legacyMode ? (legacyCharges?.length ?? 0) : activeV2.length;

  const totalChargesNum = useMemo(() => {
    if (legacyMode) {
      return legacyCharges.reduce((sum, c) => sum + (c.amount || 0), 0);
    }
    // Charges already on an earlier bill (guest split) are not payable again.
    return activeV2.reduce((sum, c) => sum + (c.billed ? 0 : parseFloat(c.amount) || 0), 0);
  }, [legacyMode, legacyCharges, activeV2]);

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

  const openAddModal = () => {
    setEditTarget(null);
    setChargeName("");
    setAmount("");
    setSelectedTypeId(null);
    setSaveAsReusable(false);
    if (!legacyMode) {
      pickType(firstChoice(configuredTypes));
      void refreshTypes();
    }
    setModalOpen(true);
  };

  const openEditModal = (idOrKey: number | string, name: string, currentAmount: number) => {
    setEditTarget({ idOrKey, name, amount: currentAmount });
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
      setTypes((prev) => (prev.some((t) => t.id === created.id) ? prev : [...prev, created]));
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
      runV2(
        (o) => updatePosCharge(o.id, Number(editTarget.idOrKey), amount.trim(), o.version, trimmedName),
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

  const handleRemove = (idOrKey: number | string) => {
    if (legacyMode) {
      onRemoveLegacyCharge?.(String(idOrKey));
      return;
    }
    runV2((o) => voidPosCharge(o.id, Number(idOrKey), o.version, "removed at POS"));
  };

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
                        onClick={() => handleRemove(c.line_key)}
                      >
                        Remove
                      </button>
                    </>
                  )}
                </span>
              </div>
            ))}

          {!legacyMode &&
            activeV2.map((c) => (
              <div key={c.id} className="flex items-center justify-between gap-2 py-0.5">
                <span className="min-w-0">
                  <span className="block truncate font-medium text-slate-800">
                    {c.description || c.name}
                  </span>
                  <span className="block text-[10px] text-slate-400">
                    {chargeTaxText(c, typeById.get(c.charge_type_id))}
                    {c.accounting_treatment === "liability" && " · fee we pay on"}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <span className="tabular-nums font-medium text-slate-800">
                    {currencySign()}{formatMoney(Number(c.amount))}
                  </span>
                  {c.billed && <span className="text-[10px] font-semibold text-emerald-700">Billed</span>}
                  {editable && !c.billed && (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        className="text-xs font-medium text-blue-600 hover:underline"
                        onClick={() =>
                          openEditModal(
                            c.id,
                            c.description || c.name,
                            parseFloat(c.amount) || 0,
                          )
                        }
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        className="text-xs font-medium text-red-600 hover:underline"
                        onClick={() => handleRemove(c.id)}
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
                <label className="block space-y-1.5">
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
                </label>

                <label className="block space-y-1.5">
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
                </label>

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
                    {chargeName.trim() && chargeName.trim().toLowerCase() !== selectedType.name.toLowerCase() && (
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
                  disabled={busy || !chargeName.trim() || !(Number(amount) > 0)}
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
