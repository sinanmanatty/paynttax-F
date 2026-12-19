import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDownLeft, ArrowUpRight, Landmark, Wallet } from "lucide-react";

import { getBanks } from "../../services/creations/bankService";
import { getAllLedgers } from "../../services/creations/ledgerService";
import { getAllCustomers } from "../../services/creations/customerService";
import { getAllSuppliers } from "../../services/creations/supplierService";
import { getResponseList } from "../../utils/apiResponse";
import { numberLocale } from "../../utils/currency";
import { moneyDigits, moneyTolerance } from "../../utils/money";

type CashBankRow = {
  key: string;
  label: string;
  sublabel: string;
  balance: number;
};

type PartySummary = {
  receivables: number;
  receivableCount: number;
  payables: number;
  payableCount: number;
};

const fmt = (n: number) =>
  n.toLocaleString(numberLocale(), moneyDigits());

export default function AdminFinancialPosition() {
  const [accounts, setAccounts] = useState<CashBankRow[]>([]);
  const [party, setParty] = useState<PartySummary>({
    receivables: 0,
    receivableCount: 0,
    payables: 0,
    payableCount: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      Promise.resolve(getBanks()).catch(() => null),
      Promise.resolve(getAllLedgers()).catch(() => null),
      Promise.resolve(getAllCustomers({ direct_only: true })).catch(() => null),
      Promise.resolve(getAllSuppliers({ direct_only: true })).catch(() => null),
    ])
      .then(([bankRes, ledgerRes, custRes, supRes]) => {
        if (!active) return;

        const bankRows: CashBankRow[] = getResponseList<any>(bankRes).map((b) => ({
          key: `bank-${b.id}`,
          label: String(b.name || `Bank #${b.id}`),
          sublabel: b.account_number ? `A/C ${b.account_number}` : "Bank",
          balance: Number(b.balance ?? 0),
        }));

        const ledgers = getResponseList<any>(ledgerRes);
        const cashLedgers: CashBankRow[] = ledgers
          .filter(
            (l) =>
              l.ledger_code === "CASH-IN-HAND" ||
              l.is_petty_cash_fund ||
              String(l.account_group || "").toUpperCase() === "CASH-IN-HAND",
          )
          .map((l) => ({
            key: `cash-${l.id}`,
            label: String(l.ledger_name || "Cash"),
            sublabel: l.is_petty_cash_fund ? "Petty Cash" : "Cash",
            balance: Number(l.current_ledger_balance ?? 0),
          }));

        setAccounts([...cashLedgers, ...bankRows]);

        const customers = getResponseList<any>(custRes);
        let receivables = 0;
        let receivableCount = 0;
        for (const c of customers) {
          const bal = Number(c.current_ledger_balance ?? 0);
          if (bal > moneyTolerance()) {
            receivables += bal;
            receivableCount += 1;
          }
        }

        const suppliers = getResponseList<any>(supRes);
        let payables = 0;
        let payableCount = 0;
        for (const s of suppliers) {
          const bal = Number(s.current_ledger_balance ?? 0);
          if (bal < -moneyTolerance()) {
            payables += Math.abs(bal);
            payableCount += 1;
          }
        }

        setParty({ receivables, receivableCount, payables, payableCount });
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const totalLiquid = accounts.reduce((sum, a) => sum + a.balance, 0);
  const netWorking = party.receivables - party.payables;

  return (
    <div className="mt-3 grid gap-3 lg:grid-cols-2">
      {/* Cash & Bank Liquidity */}
      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <Landmark size={18} className="text-[#0146AD]" />
            <div>
              <h2 className="text-base font-semibold text-slate-950">Cash &amp; Bank Balances</h2>
              <p className="text-xs text-slate-500">Live ledger liquidity across cash and bank accounts.</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-[11px] font-semibold uppercase text-slate-400">Total Liquidity</p>
            <p className={`text-lg font-bold ${totalLiquid >= 0 ? "text-emerald-700" : "text-red-700"}`}>
              {fmt(totalLiquid)}
            </p>
          </div>
        </div>

        {loading ? (
          <div className="mt-4 space-y-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-10 animate-pulse rounded-md bg-slate-50" />
            ))}
          </div>
        ) : accounts.length > 0 ? (
          <div className="mt-4 divide-y divide-slate-100 rounded-md border border-slate-200">
            {accounts.map((acc) => (
              <div key={acc.key} className="flex items-center justify-between px-3 py-2.5 text-sm">
                <div>
                  <p className="font-medium text-slate-800">{acc.label}</p>
                  <p className="text-[11px] text-slate-400">{acc.sublabel}</p>
                </div>
                <span className={`font-semibold ${acc.balance >= 0 ? "text-slate-900" : "text-red-600"}`}>
                  {fmt(Math.abs(acc.balance))} {acc.balance > 0 ? "Dr" : acc.balance < 0 ? "Cr" : ""}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-4 rounded-md border border-slate-100 px-3 py-4 text-center text-sm text-slate-400">
            No cash or bank accounts configured.
          </p>
        )}

        <div className="mt-3 flex flex-wrap justify-end gap-3 text-xs font-semibold text-[#0146AD]">
          <Link to="/report/cash-book" className="hover:underline">
            View Cash Book →
          </Link>
          <Link to="/report/bank-book" className="hover:underline">
            View Bank Book →
          </Link>
        </div>
      </section>

      {/* Receivables vs Payables */}
      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <Wallet size={18} className="text-[#0146AD]" />
            <div>
              <h2 className="text-base font-semibold text-slate-950">Receivables vs Payables</h2>
              <p className="text-xs text-slate-500">Outstanding customer dues vs supplier payables.</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-[11px] font-semibold uppercase text-slate-400">Net Position</p>
            <p className={`text-lg font-bold ${netWorking >= 0 ? "text-emerald-700" : "text-amber-700"}`}>
              {netWorking >= 0 ? "+" : "-"}
              {fmt(Math.abs(netWorking))}
            </p>
          </div>
        </div>

        {loading ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="h-24 animate-pulse rounded-md bg-slate-50" />
            <div className="h-24 animate-pulse rounded-md bg-slate-50" />
          </div>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-md border border-emerald-100 bg-emerald-50/50 p-4">
              <div className="flex items-center justify-between text-emerald-700">
                <span className="text-xs font-semibold uppercase">Receivables (AR)</span>
                <ArrowDownLeft size={16} />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-950">{fmt(party.receivables)}</p>
              <p className="mt-1 text-xs text-slate-500">
                {party.receivableCount} {party.receivableCount === 1 ? "customer" : "customers"} with balance due
              </p>
            </div>

            <div className="rounded-md border border-amber-100 bg-amber-50/50 p-4">
              <div className="flex items-center justify-between text-amber-700">
                <span className="text-xs font-semibold uppercase">Payables (AP)</span>
                <ArrowUpRight size={16} />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-950">{fmt(party.payables)}</p>
              <p className="mt-1 text-xs text-slate-500">
                {party.payableCount} {party.payableCount === 1 ? "supplier" : "suppliers"} owed
              </p>
            </div>
          </div>
        )}

        <div className="mt-3 flex justify-end text-xs font-semibold text-[#0146AD]">
          <Link to="/billing/ledger" className="hover:underline">
            Settle in Ledger Fund →
          </Link>
        </div>
      </section>
    </div>
  );
}
