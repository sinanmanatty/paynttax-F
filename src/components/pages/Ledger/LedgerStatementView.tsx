// LF-04 Phase 2: GL-backed Customer / Supplier Ledger Statement.
//
// The backend (GET /ledger-fund/{customer,supplier}/statement) owns every figure: opening balance,
// per-row running balance, totals, closing balance and the DR/CR side (customer: debit-positive
// receivable; supplier: credit-positive payable). This view renders them exactly as given. It never
// sums rows, never recomputes a balance and never falls back to document totals.
import { useEffect, useMemo, useState } from "react";

import {
  getCustomerLedgerFund,
  getCustomerLedgerStatement,
  getSupplierLedgerFund,
  getSupplierLedgerStatement,
  type GlStatement,
} from "../../../services/billing/ledgerService";
import {
  LEGACY_OPENING_WARNING,
  formatAmountWithSide,
  formatIsoDate,
  formatPeriod,
  statementErrorMessage,
} from "./ledgerStatementFormat";
import { currencyMark } from "../../../utils/currency";

type Party = { id: number; name: string };

interface Props {
  type: "customer" | "supplier";
  initialPartyId?: number;
  initialPartyName?: string;
  onPartyChange?: (partyId: number | undefined, partyName?: string) => void;
}

const money = (amount: number | null | undefined, side?: GlStatement["closingSide"]) =>
  `${currencyMark()} ${formatAmountWithSide(amount, side)}`;

export default function LedgerStatementView({ type, initialPartyId, initialPartyName, onPartyChange }: Props) {
  const isCustomer = type === "customer";
  const noun = isCustomer ? "Customer" : "Supplier";

  const [parties, setParties] = useState<Party[]>([]);
  const [partyId, setPartyId] = useState<number | undefined>(initialPartyId);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<GlStatement | null>(null);
  // the party list itself was refused (403): show Access Denied, never an empty selector
  const [listDenied, setListDenied] = useState(false);

  // party list: ids and names only (never a balance source)
  useEffect(() => {
    let live = true;
    const load = isCustomer ? getCustomerLedgerFund : getSupplierLedgerFund;
    load()
      .then((res: any) => {
        if (!live) return;
        const list: any[] = res?.data?.data ?? [];
        setParties(list.map((p) => ({ id: Number(p.id), name: String(p.name ?? p.ledger_name ?? "Unknown") })));
      })
      .catch((err: any) => {
        if (!live) return;
        setParties([]);
        setListDenied(err?.response?.status === 403);
      });
    return () => {
      live = false;
    };
  }, [isCustomer]);

  const options = useMemo(() => {
    const known = parties.some((p) => p.id === initialPartyId);
    return initialPartyId && !known ? [{ id: initialPartyId, name: initialPartyName || `${noun} #${initialPartyId}` }, ...parties] : parties;
  }, [parties, initialPartyId, initialPartyName, noun]);

  // server-filtered statement; every change of party / dates re-requests it
  useEffect(() => {
    let live = true;
    setData(null);
    if (!partyId) {
      setError(null);
      return;
    }
    if (fromDate && toDate && fromDate > toDate) {
      setError("Invalid date range: From Date is after To Date.");
      return;
    }
    setError(null);
    setLoading(true);
    const request = isCustomer
      ? getCustomerLedgerStatement(partyId, fromDate || undefined, toDate || undefined)
      : getSupplierLedgerStatement(partyId, fromDate || undefined, toDate || undefined);
    request
      .then((res: any) => {
        if (live) setData(res?.data?.data ?? null);
      })
      .catch((err: unknown) => {
        if (live) setError(statementErrorMessage(err));
      })
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [isCustomer, partyId, fromDate, toDate]);

  // Printing is intentionally not offered here: the shared report print form prints placeholder company
  // details and no verified company identity is available to this view.
  const partyName = options.find((p) => p.id === partyId)?.name ?? initialPartyName ?? "";

  if (listDenied) {
    return (
      <div className="p-4">
        <div role="alert" data-testid="access-denied" className="rounded border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
          Access Denied. You do not have permission to view {noun.toLowerCase()} ledger statements.
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3 p-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-sm">
          <span className="mb-1 block font-medium text-gray-700">{noun}</span>
          <select
            aria-label={noun}
            className="min-w-56 rounded border border-gray-300 px-2 py-1.5"
            value={partyId ?? ""}
            onChange={(e) => {
              const nextId = e.target.value ? Number(e.target.value) : undefined;
              setPartyId(nextId);
              onPartyChange?.(nextId, options.find((p) => p.id === nextId)?.name);
            }}
          >
            <option value="">Select {noun.toLowerCase()}</option>
            {options.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-gray-700">From Date</span>
          <input
            type="date"
            aria-label="From Date"
            className="rounded border border-gray-300 px-2 py-1.5"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
          />
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-gray-700">To Date</span>
          <input
            type="date"
            aria-label="To Date"
            className="rounded border border-gray-300 px-2 py-1.5"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
          />
        </label>
      </div>

      {!partyId && <p className="text-sm text-slate-500">Select a {noun.toLowerCase()} to view the statement.</p>}

      {partyId && loading && <p className="text-sm text-slate-500">Loading statement...</p>}

      {error && (
        <div role="alert" className="rounded border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      {data && !error && (
        <>
          <p className="text-sm text-slate-600">
            <span className="font-semibold">{partyName}</span> · Period:{" "}
            <span data-testid="statement-period">{formatPeriod(data.fromDate, data.toDate)}</span> ·{" "}
            <span>{isCustomer ? "DR = customer owes us" : "CR = we owe the supplier"}</span>
          </p>

          {data.legacyOpeningOverlap && (
            <div
              role="alert"
              data-testid="legacy-opening-warning"
              className="rounded border-2 border-amber-500 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900"
            >
              {LEGACY_OPENING_WARNING}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            <div data-testid="opening-balance" className="rounded border border-gray-200 p-2">
              <div className="text-xs text-slate-500">Opening Balance</div>
              <div className="text-base font-semibold">{money(data.openingBalance, data.openingSide)}</div>
            </div>
            <div data-testid="total-debit" className="rounded border border-gray-200 p-2">
              <div className="text-xs text-slate-500">Total Debit</div>
              <div className="text-base font-semibold">{money(data.totalDebit)}</div>
            </div>
            <div data-testid="total-credit" className="rounded border border-gray-200 p-2">
              <div className="text-xs text-slate-500">Total Credit</div>
              <div className="text-base font-semibold">{money(data.totalCredit)}</div>
            </div>
            <div data-testid="closing-balance" className="rounded border border-gray-300 bg-gray-50 p-2">
              <div className="text-xs text-slate-500">Closing Balance</div>
              <div className="text-base font-semibold">{money(data.closingBalance, data.closingSide)}</div>
            </div>
          </div>

          {data.rows.length === 0 ? (
            <p className="text-sm text-slate-500">No transactions in this period.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="rt-cards w-full border-collapse text-sm">
                <thead>
                  <tr className="bg-gray-100 text-left">
                    <th className="border border-gray-300 px-2 py-1">Date</th>
                    <th className="border border-gray-300 px-2 py-1">Voucher / Document</th>
                    <th className="border border-gray-300 px-2 py-1">Particulars</th>
                    <th className="border border-gray-300 px-2 py-1 text-right">Debit</th>
                    <th className="border border-gray-300 px-2 py-1 text-right">Credit</th>
                    <th className="border border-gray-300 px-2 py-1 text-right">Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((r, i) => (
                    <tr key={`${r.voucherId}-${r.ledgerId}-${r.sl}`} data-testid={`row-${i}`}>
                      <td data-testid={`row-date-${i}`} className="border border-gray-300 px-2 py-1">
                        {formatIsoDate(r.date)}
                      </td>
                      <td data-testid={`row-ref-${i}`} className="border border-gray-300 px-2 py-1">
                        <div className="font-medium">{r.documentRef ?? r.voucherNo}</div>
                        {r.documentRef && r.voucherNo && <div className="text-xs text-slate-500">{r.voucherNo}</div>}
                      </td>
                      <td className="border border-gray-300 px-2 py-1">
                        {r.particulars}
                        {r.isReversal && (
                          <span className="ml-2 rounded bg-orange-100 px-1.5 py-0.5 text-xs font-semibold text-orange-700">Reversal</span>
                        )}
                        {!r.isReversal && r.voucherStatus === "reversed" && (
                          <span className="ml-2 rounded bg-gray-200 px-1.5 py-0.5 text-xs font-semibold text-gray-700">Reversed</span>
                        )}
                      </td>
                      <td className="border border-gray-300 px-2 py-1 text-right">{r.debit ? money(r.debit) : ""}</td>
                      <td className="border border-gray-300 px-2 py-1 text-right">{r.credit ? money(r.credit) : ""}</td>
                      <td data-testid={`row-balance-${i}`} className="border border-gray-300 px-2 py-1 text-right font-medium">
                        {formatAmountWithSide(r.runningBalance, r.balanceSide)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
