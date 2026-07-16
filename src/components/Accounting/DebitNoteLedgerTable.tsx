import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Trash2 } from "lucide-react";
import { getAllLedgers, createLedger } from "../../services/creations/ledgerService";
import type { DebitNoteLineCreate, DebitCredit } from "../../services/inventory/debitNoteService";
import RightDrawer from "../common/RightDrawer";
import LedgerForm from "../creation/LedgerForm";
import { NarrationModal } from "../POS/NarrationModal";

// ─── Types ─────────────────────────────────────────────────────────────────

interface LedgerOption {
  id: number;
  name: string;
}

interface Row {
  debit_credit: DebitCredit;
  ledger_id: number | null;
  ledger_name: string;
  narration: string;
  debit_amount: number;
  credit_amount: number;
}

const makeEmptyRow = (): Row => ({
  debit_credit: "Debit",   // ← debit note default (credit note version defaults to "Credit")
  ledger_id: null,
  ledger_name: "",
  narration: "",
  debit_amount: 0,
  credit_amount: 0,
});

interface Props {
  onGetLines?: (fn: () => DebitNoteLineCreate[]) => void;
  onTotalsChange?: (totalDebit: number, totalCredit: number) => void;
}

// ─── Ledger name cell ────────────────────────────────────────────────────

function LedgerNameCell({
  row,
  onPick,
  onClear,
  allLedgers,
  loadingLedgers,
}: {
  row: Row;
  onPick: (ledger: LedgerOption) => void;
  onClear: () => void;
  allLedgers: LedgerOption[];
  loadingLedgers: boolean;
}) {
  const [query, setQuery] = useState(row.ledger_name);
  const [hasTypedSearch, setHasTypedSearch] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; width: number } | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => setQuery(row.ledger_name), [row.ledger_name]);

  const filtered = useMemo(() => {
    if (!hasTypedSearch || !query.trim()) return [];
    const q = query.trim().toLowerCase();
    return allLedgers.filter((l) => l.name.toLowerCase().includes(q)).slice(0, 20);
  }, [hasTypedSearch, query, allLedgers]);

  const openDropdown = () => {
    const rect = wrapperRef.current?.getBoundingClientRect();
    if (rect) setCoords({ top: rect.bottom + 4, left: rect.left, width: rect.width });
    setShowDropdown(true);
  };

  const handleQueryChange = (value: string) => {
    setQuery(value);
    setHasTypedSearch(Boolean(value.trim()));

    if (row.ledger_id) onClear();

    openDropdown();
  };

  useEffect(() => {
    if (!showDropdown) return;
    const handleScroll = () => setShowDropdown(false);
    window.addEventListener("scroll", handleScroll, true);
    window.addEventListener("resize", handleScroll);
    return () => {
      window.removeEventListener("scroll", handleScroll, true);
      window.removeEventListener("resize", handleScroll);
    };
  }, [showDropdown]);

  return (
    <div ref={wrapperRef} className="relative">
      <div className="relative">
        <input
          value={query}
          onChange={(e) => {
            handleQueryChange(e.target.value);
          }}
          onFocus={openDropdown}
          onBlur={() => setTimeout(() => setShowDropdown(false), 150)}
          placeholder="Ledger Name"
          className="w-full border-0 bg-transparent px-2 py-1.5 text-sm focus:outline-none placeholder:text-gray-400"
        />
        {query && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              setQuery("");
              setHasTypedSearch(false);
              onClear();
              setShowDropdown(false);
            }}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-sm"
          >
            ✕
          </button>
        )}
      </div>

      {showDropdown && coords &&
        createPortal(
          <div
            style={{ position: "fixed", top: coords.top, left: coords.left, width: coords.width }}
            className="z-50 bg-white border border-gray-200 rounded-lg max-h-48 overflow-y-auto shadow-lg"
          >
            {!hasTypedSearch || !query.trim() ? (
              <div className="px-3 py-3 text-sm text-center text-gray-400">Type to search</div>
            ) : loadingLedgers ? (
              <div className="px-3 py-2 text-xs text-gray-400">Loading ledgers...</div>
            ) : filtered.length === 0 ? (
              <div className="px-3 py-2 text-xs text-gray-400">No ledgers found</div>
            ) : (
              filtered.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    onPick(l);
                    setQuery(l.name);
                    setShowDropdown(false);
                  }}
                  className="w-full text-left px-3 py-1.5 text-sm text-gray-700 hover:bg-blue-50 transition-colors"
                >
                  {l.name}
                </button>
              ))
            )}
          </div>,
          document.body
        )}
    </div>
  );
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function DebitNoteLedgerTable({ onGetLines, onTotalsChange }: Props) {
  const [rows, setRows] = useState<Row[]>([makeEmptyRow()]);
  const [allLedgers, setAllLedgers] = useState<LedgerOption[]>([]);
  const [loadingLedgers, setLoadingLedgers] = useState(false);

  // ── "Create Ledger" drawer (same flow as CreditNoteLedgerTable / LedgerPage) ──
  const [ledgerDrawerOpen, setLedgerDrawerOpen] = useState(false);
  const [newLedgerFormData, setNewLedgerFormData] = useState<any>(null);
  const [savingLedger, setSavingLedger] = useState(false);

  // ── Narration modal ───────────────────────────────────────────────────────
  const [narrationRowIndex, setNarrationRowIndex] = useState<number | null>(null);

  const loadLedgers = () => {
    setLoadingLedgers(true);
    getAllLedgers()
      .then((res: any) => {
        const raw = res?.data?.data ?? res?.data ?? [];
        setAllLedgers(
          raw.map((l: any) => ({
            id: l.id,
            name: l.name ?? l.ledger_name ?? `Ledger #${l.id}`,
          }))
        );
      })
      .catch(() => {})
      .finally(() => setLoadingLedgers(false));
  };

  useEffect(() => {
    loadLedgers();
  }, []);


  const handleSubmitLedger = async () => {
    if (!newLedgerFormData) return;
    setSavingLedger(true);
    try {
      await createLedger(newLedgerFormData);
      loadLedgers();
      setLedgerDrawerOpen(false);
      setNewLedgerFormData(null);
    } catch (err: any) {
      // eslint-disable-next-line no-alert
      alert(err?.response?.data?.detail || "Failed to create ledger");
    } finally {
      setSavingLedger(false);
    }
  };

  const totals = useMemo(() => {
    const totalDebit  = rows.reduce((sum, r) => sum + (Number(r.debit_amount)  || 0), 0);
    const totalCredit = rows.reduce((sum, r) => sum + (Number(r.credit_amount) || 0), 0);
    return { totalDebit, totalCredit };
  }, [rows]);

  useEffect(() => {
    onTotalsChange?.(totals.totalDebit, totals.totalCredit);
  }, [totals, onTotalsChange]);

  useEffect(() => {
    if (!onGetLines) return;
    onGetLines(() =>
      rows
        .filter((r) => r.ledger_name.trim() !== "" && (r.debit_amount > 0 || r.credit_amount > 0))
        .map((r) => ({
          debit_credit: r.debit_credit,
          ledger_id: r.ledger_id,
          ledger_name: r.ledger_name,
          narration: r.narration || undefined,
          debit_amount: r.debit_amount,
          credit_amount: r.credit_amount,
        }))
    );
  }, [rows, onGetLines]);

  const updateRow = (index: number, patch: Partial<Row>) =>
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, ...patch } : r)));

  const handleTypeChange = (index: number, type: DebitCredit) =>
    updateRow(index, {
      debit_credit: type,
      debit_amount: type === "Debit" ? rows[index].debit_amount : 0,
      credit_amount: type === "Credit" ? rows[index].credit_amount : 0,
    });

  const addRow = () => setRows((prev) => [...prev, makeEmptyRow()]);
  const deleteRow = (index: number) =>
    setRows((prev) => (prev.length === 1 ? [makeEmptyRow()] : prev.filter((_, i) => i !== index)));

  return (
    <div className="space-y-0">


      <div className="border border-gray-200 rounded-t-lg overflow-x-auto">
        <table className="w-full text-sm border-separate border-spacing-0">
          <thead>
            <tr className="bg-[#f0f4fa] text-gray-500 text-xs font-semibold">
              <th className="px-3 py-2 text-left border-b border-r border-gray-200 w-36">Debit/Credit</th>
              <th className="px-3 py-2 text-left border-b border-r border-gray-200">Ledger Name</th>
              <th className="px-3 py-2 text-right border-b border-r border-gray-200 w-40">Debit Amount</th>
              <th className="px-3 py-2 text-right border-b border-r border-gray-200 w-40">Credit Amount</th>
              <th className="px-3 py-2 border-b border-gray-200 w-28" />
            </tr>
          </thead>
          <tbody>
            {rows.map((row, idx) => (
              <tr key={idx} className="hover:bg-blue-50/30 transition-colors">
                <td className="px-2 py-1.5 border-b border-r border-gray-200">
                  <select
                    value={row.debit_credit}
                    onChange={(e) => handleTypeChange(idx, e.target.value as DebitCredit)}
                    className="w-full border-0 bg-transparent px-1 py-1 text-sm focus:outline-none"
                  >
                    <option value="Debit">Debit</option>
                    <option value="Credit">Credit</option>
                  </select>
                </td>

                <td className="px-2 py-1.5 border-b border-r border-gray-200 min-w-[220px]">
                  <div className="flex items-center gap-3">
                    <div className="flex-1">
                      <LedgerNameCell
                        row={row}
                        allLedgers={allLedgers}
                        loadingLedgers={loadingLedgers}
                        onPick={(l) => updateRow(idx, { ledger_id: l.id, ledger_name: l.name })}
                        onClear={() => updateRow(idx, { ledger_id: null, ledger_name: "" })}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setNarrationRowIndex(idx)}
                      className="flex items-center gap-1 text-[#0146AD] text-xs font-medium whitespace-nowrap hover:opacity-80 transition-opacity"
                    >
                      <span className="text-sm leading-none">+</span>
                      {row.narration ? "Edit Narration" : "Add Narration"}
                    </button>
                  </div>
                  {row.narration && (
                    <div className="mt-1 border-t border-gray-100 pt-1 text-xs text-gray-500">
                      {row.narration}
                    </div>
                  )}
                </td>

                <td className="px-2 py-1.5 border-b border-r border-gray-200">
                  <input
                    type="number"
                    disabled={row.debit_credit === "Credit"}
                    value={row.debit_amount}
                    onChange={(e) => updateRow(idx, { debit_amount: Number(e.target.value) })}
                    className={`w-full border-0 px-2 py-1 text-sm text-right focus:outline-none
                      ${row.debit_credit === "Credit" ? "bg-gray-100 text-gray-400 cursor-not-allowed" : "bg-transparent"}`}
                  />
                </td>

                <td className="px-2 py-1.5 border-b border-r border-gray-200">
                  <input
                    type="number"
                    disabled={row.debit_credit === "Debit"}
                    value={row.credit_amount}
                    onChange={(e) => updateRow(idx, { credit_amount: Number(e.target.value) })}
                    className={`w-full border-0 px-2 py-1 text-sm text-right focus:outline-none
                      ${row.debit_credit === "Debit" ? "bg-gray-100 text-gray-400 cursor-not-allowed" : "bg-transparent"}`}
                  />
                </td>

                <td className="px-2 py-1.5 border-b border-gray-200">
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={addRow}
                      className="px-3 h-8 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 transition-colors whitespace-nowrap"
                    >
                      Add Row
                    </button>
                    {rows.length > 1 && (
                      <button
                        type="button"
                        onClick={() => deleteRow(idx)}
                        className="text-red-400 hover:text-red-600 p-1 rounded hover:bg-red-50 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}

            <tr>
              <td colSpan={2} className="px-3 py-2 text-right font-semibold text-gray-700 border-b border-r border-gray-200">
                TOTAL
              </td>
              <td className="px-3 py-2 text-right font-semibold text-green-600 border-b border-r border-gray-200">
                {totals.totalDebit.toFixed(3)}
              </td>
              <td className="px-3 py-2 text-right font-semibold text-red-600 border-b border-r border-gray-200">
                {totals.totalCredit.toFixed(3)}
              </td>
              <td className="border-b border-gray-200" />
            </tr>
          </tbody>
        </table>
      </div>

      <div className="border border-t-0 border-gray-200 rounded-b-lg px-3 py-1.5 text-right text-xs text-gray-400">
        * Every debit has a corresponding credit.
      </div>

      {/* ── Create Ledger drawer ─────────────────────────────────────────── */}
      <RightDrawer
        open={ledgerDrawerOpen}
        onClose={() => { setLedgerDrawerOpen(false); setNewLedgerFormData(null); }}
        title="Create Ledger"
        submitLabel={savingLedger ? "CREATING..." : "CREATE"}
        onSubmit={handleSubmitLedger}
      >
        <LedgerForm
          mode="create"
          initialData={null}
          setFormData={setNewLedgerFormData}
          onStatusChange={() => {}}
        />
      </RightDrawer>

      {/* ── Narration modal ──────────────────────────────────────────────── */}
      <NarrationModal
        open={narrationRowIndex !== null}
        onClose={() => setNarrationRowIndex(null)}
        initialValue={narrationRowIndex !== null ? rows[narrationRowIndex]?.narration ?? "" : ""}
        onSave={(value) => {
          if (narrationRowIndex !== null) updateRow(narrationRowIndex, { narration: value });
        }}
        onDone={(value) => {
          if (narrationRowIndex !== null) updateRow(narrationRowIndex, { narration: value });
          setNarrationRowIndex(null);
        }}
      />
    </div>
  );
}
