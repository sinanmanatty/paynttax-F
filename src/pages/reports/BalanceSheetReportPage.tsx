import { useEffect, useState } from "react";
import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import { getBalanceSheet } from "../../services/reports/reportsService";

type BalanceSheetData = {
  asOf: string;
  assets: { cashAndBank: number; accountsReceivable: number; inventoryValue: number; total: number };
  liabilities: { accountsPayable: number; total: number };
  equity: { retainedEarnings: number; total: number; note: string };
  totalLiabilitiesAndEquity: number;
};

const fmt = (n: number) =>
  n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function Row({ label, value, bold = false, indent = false }: { label: string; value: string; bold?: boolean; indent?: boolean }) {
  return (
    <div className={`flex justify-between py-2 ${indent ? "pl-6" : ""} ${bold ? "font-semibold border-t border-gray-200 mt-1 pt-2" : ""}`}>
      <span className="text-sm text-gray-700">{label}</span>
      <span className="text-sm text-gray-900">{value}</span>
    </div>
  );
}

export default function BalanceSheetReportPage() {
  const [data, setData] = useState<BalanceSheetData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getBalanceSheet()
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, []);

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type={"balance_sheet_report" as any} />
        <MineWhiteBody>
          <div className="p-6 max-w-2xl mx-auto">
            <h2 className="text-lg font-semibold mb-1">Balance Sheet</h2>
            <p className="text-sm text-gray-500 mb-6">As of {data?.asOf ?? "—"}</p>

            {loading && <p className="text-sm text-gray-500">Loading...</p>}

            {!loading && !data && (
              <p className="text-sm text-red-600">Unable to load Balance Sheet data.</p>
            )}

            {!loading && data && (
              <div className="grid grid-cols-1 gap-8">
                <div>
                  <h3 className="text-sm font-semibold text-gray-800 mb-2">Assets</h3>
                  <Row label="Cash &amp; Bank" value={fmt(data.assets.cashAndBank)} indent />
                  <Row label="Accounts Receivable" value={fmt(data.assets.accountsReceivable)} indent />
                  <Row label="Inventory Value" value={fmt(data.assets.inventoryValue)} indent />
                  <Row label="Total Assets" value={fmt(data.assets.total)} bold />
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-gray-800 mb-2">Liabilities</h3>
                  <Row label="Accounts Payable" value={fmt(data.liabilities.accountsPayable)} indent />
                  <Row label="Total Liabilities" value={fmt(data.liabilities.total)} bold />
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-gray-800 mb-2">Equity</h3>
                  <Row label="Retained Earnings (plug)" value={fmt(data.equity.retainedEarnings)} indent />
                  <Row label="Total Equity" value={fmt(data.equity.total)} bold />
                  <p className="text-xs text-gray-500 mt-2">{data.equity.note}</p>
                </div>

                <Row label="Total Liabilities + Equity" value={fmt(data.totalLiabilitiesAndEquity)} bold />
              </div>
            )}
          </div>
        </MineWhiteBody>
      </div>
    </Layout>
  );
}