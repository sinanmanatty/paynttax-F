import { useEffect, useState } from "react";
import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import { getProfitAndLoss } from "../../services/reports/reportsService";

type PnLData = {
  period: { from?: string; to?: string };
  revenue: { grossSales: number; salesReturns: number; netRevenue: number };
  costOfGoodsSold: number;
  grossProfit: number;
  grossMarginPct: number;
  operatingExpenses: number | null;
  operatingExpensesNote?: string;
  netProfit: number | null;
  netProfitNote?: string;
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

export default function ProfitLossReportPage() {
  const [data, setData] = useState<PnLData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getProfitAndLoss()
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, []);

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type={"profit_loss_report" as any} />
        <MineWhiteBody>
          <div className="p-6 max-w-2xl mx-auto">
            <h2 className="text-lg font-semibold mb-1">Profit &amp; Loss Statement</h2>
            <p className="text-sm text-gray-500 mb-6">
              {data?.period?.from || data?.period?.to
                ? `${data.period.from ?? "Start"} – ${data.period.to ?? "Today"}`
                : "All time"}
            </p>

            {loading && <p className="text-sm text-gray-500">Loading...</p>}

            {!loading && !data && (
              <p className="text-sm text-red-600">Unable to load Profit &amp; Loss data.</p>
            )}

            {!loading && data && (
              <div>
                <Row label="Gross Sales" value={fmt(data.revenue.grossSales)} indent />
                <Row label="Less: Sales Returns" value={`(${fmt(data.revenue.salesReturns)})`} indent />
                <Row label="Net Revenue" value={fmt(data.revenue.netRevenue)} bold />

                <div className="h-2" />
                <Row label="Cost of Goods Sold" value={`(${fmt(data.costOfGoodsSold)})`} indent />
                <Row label="Gross Profit" value={fmt(data.grossProfit)} bold />
                <Row label="Gross Margin" value={`${data.grossMarginPct}%`} indent />

                <div className="h-4" />
                <div className="rounded-md bg-amber-50 border border-amber-200 p-4">
                  <p className="text-sm font-medium text-amber-800">Operating Expenses — Pending</p>
                  <p className="text-sm text-amber-700 mt-1">{data.operatingExpensesNote}</p>
                </div>

                <div className="h-2" />
                <div className="rounded-md bg-gray-50 border border-gray-200 p-4">
                  <p className="text-sm font-medium text-gray-700">Net Profit — Pending</p>
                  <p className="text-sm text-gray-600 mt-1">{data.netProfitNote}</p>
                </div>
              </div>
            )}
          </div>
        </MineWhiteBody>
      </div>
    </Layout>
  );
}