import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Trash2 } from "lucide-react";
import { getAllLedgers } from "../../services/creations/ledgerService";
import { NarrationModal } from "../POS/NarrationModal";

export type DebitCredit = "Debit" | "Credit";

export type AccountingNoteLine = {
  debit_credit: DebitCredit;
  ledger_id?: number | null;
  ledger_name: string;
  narration?: string;
  debit_amount: number;
  credit_amount: number;
};

type LedgerOption = {
  id: number;
  name: string;
};

type Row = {
  debit_credit: DebitCredit;
  ledger_id: number | null;
  ledger_name: string;
  narration: string;
  debit_amount: number;
  credit_amount: number;
};

type Props<TLine extends AccountingNoteLine> = {
  defaultDebitCredit: DebitCredit;
  onGetLines?: (fn: () => TLine[]) => void;
  onTotalsChange?: (totalDebit: number, totalCredit: number) => void;
};

function makeEmptyRow(defaultDebitCredit: DebitCredit): Row {
  return {
    debit_credit: defaultDebitCredit,
    ledger_id: null,
    ledger_name: "",
    narration: "",
    debit_amount: 0,
    credit_amount: 0,
  };
}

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
    return allLedgers
      .filter((ledger) => ledger.name.toLowerCase().includes(q))
      .slice(0, 20);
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
    const close = () => setShowDropdown(false);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [showDropdown]);

  return (
    <div ref={wrapperRef} className="relative">
      <div className="relative">
        <input
          value={query}
          onChange={(event) => handleQueryChange(event.target.value)}
          onFocus={openDropdown}
          onBlur={() => setTimeout(() => setShowDropdown(false), 150)}
          placeholder="Ledger Name"
          className="w-full border-0 bg-transparent px-2 py-1.5 text-sm focus:outline-none placeholder:text-gray-400"
        />
        {query && (
          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              setQuery("");
              setHasTypedSearch(false);
              onClear();
              setShowDropdown(false);
            }}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-sm text-gray-400 hover:text-gray-600"
          >
            x
          </button>
        )}
      </div>

      {showDropdown &&
        coords &&
        createPortal(
          <div
            style={{
              position: "fixed",
              top: coords.top,
              left: coords.left,
              width: coords.width,
            }}
            className="z-50 max-h-48 overflow-y-auto rounded-lg border border-gray-200 bg-white shadow-lg"
          >
            {!hasTypedSearch || !query.trim() ? (
              <div className="px-3 py-3 text-center text-sm text-gray-400">
                Type to search
              </div>
            ) : loadingLedgers ? (
              <div className="px-3 py-2 text-xs text-gray-400">
                Loading ledgers...
              </div>
            ) : filtered.length === 0 ? (
              <div className="px-3 py-2 text-xs text-gray-400">
                No ledgers found
              </div>
            ) : (
              filtered.map((ledger) => (
                <button
                  key={ledger.id}
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    onPick(ledger);
                    setQuery(ledger.name);
                    setShowDropdown(false);
                  }}
                  className="w-full px-3 py-1.5 text-left text-sm text-gray-700 transition-colors hover:bg-blue-50"
                >
                  {ledger.name}
                </button>
              ))
            )}
          </div>,
          document.body,
        )}
    </div>
  );
}

export default function AccountingNoteLedgerTable<TLine extends AccountingNoteLine>({
  defaultDebitCredit,
  onGetLines,
  onTotalsChange,
}: Props<TLine>) {
  const [rows, setRows] = useState<Row[]>([makeEmptyRow(defaultDebitCredit)]);
  const [allLedgers, setAllLedgers] = useState<LedgerOption[]>([]);
  const [loadingLedgers, setLoadingLedgers] = useState(false);
  const [narrationRowIndex, setNarrationRowIndex] = useState<number | null>(null);

  useEffect(() => {
    setLoadingLedgers(true);
    getAllLedgers()
      .then((res: any) => {
        const raw = res?.data?.data ?? res?.data ?? [];
        setAllLedgers(
          raw.map((ledger: any) => ({
            id: ledger.id,
            name: ledger.name ?? ledger.ledger_name ?? `Ledger #${ledger.id}`,
          })),
        );
      })
      .catch(() => {})
      .finally(() => setLoadingLedgers(false));
  }, []);

  const totals = useMemo(() => {
    const totalDebit = rows.reduce(
      (sum, row) => sum + (Number(row.debit_amount) || 0),
      0,
    );
    const totalCredit = rows.reduce(
      (sum, row) => sum + (Number(row.credit_amount) || 0),
      0,
    );
    return { totalDebit, totalCredit };
  }, [rows]);

  useEffect(() => {
    onTotalsChange?.(totals.totalDebit, totals.totalCredit);
  }, [totals, onTotalsChange]);

  useEffect(() => {
    if (!onGetLines) return;
    onGetLines(() =>
      rows
        .filter(
          (row) =>
            row.ledger_name.trim() !== "" &&
            (row.debit_amount > 0 || row.credit_amount > 0),
        )
        .map(
          (row) =>
            ({
              debit_credit: row.debit_credit,
              ledger_id: row.ledger_id,
              ledger_name: row.ledger_name,
              narration: row.narration || undefined,
              debit_amount: row.debit_amount,
              credit_amount: row.credit_amount,
            }) as TLine,
        ),
    );
  }, [rows, onGetLines]);

  const updateRow = (index: number, patch: Partial<Row>) =>
    setRows((prev) =>
      prev.map((row, rowIndex) =>
        rowIndex === index ? { ...row, ...patch } : row,
      ),
    );

  const handleTypeChange = (index: number, debitCredit: DebitCredit) =>
    updateRow(index, {
      debit_credit: debitCredit,
      debit_amount: debitCredit === "Debit" ? rows[index].debit_amount : 0,
      credit_amount: debitCredit === "Credit" ? rows[index].credit_amount : 0,
    });

  const addRow = () =>
    setRows((prev) => [...prev, makeEmptyRow(defaultDebitCredit)]);

  const deleteRow = (index: number) =>
    setRows((prev) =>
      prev.length === 1
        ? [makeEmptyRow(defaultDebitCredit)]
        : prev.filter((_, rowIndex) => rowIndex !== index),
    );

  return (
    <div className="space-y-0">
      <div className="overflow-x-auto rounded-t-lg border border-gray-200">
        <table className="rt-cards w-full border-separate border-spacing-0 text-sm">
          <thead>
            <tr className="bg-[#f0f4fa] text-xs font-semibold text-gray-500">
              <th className="w-36 border-b border-r border-gray-200 px-3 py-2 text-left">
                Debit/Credit
              </th>
              <th className="border-b border-r border-gray-200 px-3 py-2 text-left">
                Ledger Name
              </th>
              <th className="w-40 border-b border-r border-gray-200 px-3 py-2 text-right">
                Debit Amount
              </th>
              <th className="w-40 border-b border-r border-gray-200 px-3 py-2 text-right">
                Credit Amount
              </th>
              <th className="w-28 border-b border-gray-200 px-3 py-2" />
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={index} className="transition-colors hover:bg-blue-50/30">
                <td className="border-b border-r border-gray-200 px-2 py-1.5">
                  <select
                    value={row.debit_credit}
                    onChange={(event) =>
                      handleTypeChange(index, event.target.value as DebitCredit)
                    }
                    className="w-full border-0 bg-transparent px-1 py-1 text-sm focus:outline-none"
                  >
                    <option value="Debit">Debit</option>
                    <option value="Credit">Credit</option>
                  </select>
                </td>

                <td className="min-w-[220px] border-b border-r border-gray-200 px-2 py-1.5">
                  <div className="flex items-center gap-3">
                    <div className="flex-1">
                      <LedgerNameCell
                        row={row}
                        allLedgers={allLedgers}
                        loadingLedgers={loadingLedgers}
                        onPick={(ledger) =>
                          updateRow(index, {
                            ledger_id: ledger.id,
                            ledger_name: ledger.name,
                          })
                        }
                        onClear={() =>
                          updateRow(index, { ledger_id: null, ledger_name: "" })
                        }
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setNarrationRowIndex(index)}
                      className="flex items-center gap-1 whitespace-nowrap text-xs font-medium text-[#0146AD] transition-opacity hover:opacity-80"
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

                <td className="border-b border-r border-gray-200 px-2 py-1.5">
                  <input
                    type="number"
                    disabled={row.debit_credit === "Credit"}
                    value={row.debit_amount}
                    onChange={(event) =>
                      updateRow(index, {
                        debit_amount: Number(event.target.value),
                      })
                    }
                    className={`w-full border-0 px-2 py-1 text-right text-sm focus:outline-none ${
                      row.debit_credit === "Credit"
                        ? "cursor-not-allowed bg-gray-100 text-gray-400"
                        : "bg-transparent"
                    }`}
                  />
                </td>

                <td className="border-b border-r border-gray-200 px-2 py-1.5">
                  <input
                    type="number"
                    disabled={row.debit_credit === "Debit"}
                    value={row.credit_amount}
                    onChange={(event) =>
                      updateRow(index, {
                        credit_amount: Number(event.target.value),
                      })
                    }
                    className={`w-full border-0 px-2 py-1 text-right text-sm focus:outline-none ${
                      row.debit_credit === "Debit"
                        ? "cursor-not-allowed bg-gray-100 text-gray-400"
                        : "bg-transparent"
                    }`}
                  />
                </td>

                <td className="border-b border-gray-200 px-2 py-1.5">
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={addRow}
                      className="h-8 whitespace-nowrap rounded-lg bg-blue-600 px-3 text-xs font-medium text-white transition-colors hover:bg-blue-700"
                    >
                      Add Row
                    </button>
                    {rows.length > 1 && (
                      <button
                        type="button"
                        onClick={() => deleteRow(index)}
                        className="rounded p-1 text-red-400 transition-colors hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}

            <tr>
              <td
                colSpan={2}
                className="border-b border-r border-gray-200 px-3 py-2 text-right font-semibold text-gray-700"
              >
                TOTAL
              </td>
              <td className="border-b border-r border-gray-200 px-3 py-2 text-right font-semibold text-green-600">
                {totals.totalDebit.toFixed(3)}
              </td>
              <td className="border-b border-r border-gray-200 px-3 py-2 text-right font-semibold text-red-600">
                {totals.totalCredit.toFixed(3)}
              </td>
              <td className="border-b border-gray-200" />
            </tr>
          </tbody>
        </table>
      </div>

      <div className="rounded-b-lg border border-t-0 border-gray-200 px-3 py-1.5 text-right text-xs text-gray-400">
        * Every debit has a corresponding credit.
      </div>

      <NarrationModal
        open={narrationRowIndex !== null}
        onClose={() => setNarrationRowIndex(null)}
        initialValue={
          narrationRowIndex !== null
            ? (rows[narrationRowIndex]?.narration ?? "")
            : ""
        }
        onSave={(value) => {
          if (narrationRowIndex !== null) {
            updateRow(narrationRowIndex, { narration: value });
          }
        }}
        onDone={(value) => {
          if (narrationRowIndex !== null) {
            updateRow(narrationRowIndex, { narration: value });
          }
          setNarrationRowIndex(null);
        }}
      />
    </div>
  );
}
