import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import { ledgerReportColumns } from "../../components/columns/ledgerReportColumns";
import { ledgerReportData } from "../../data/Reports/ledgerReportData";

const config: ReportPageConfig = {
  breadcrumbType: "ledger_report",
  title: "Ledger Report",
  subtitle: "Ledger debit and credit summary",
  subtitleSingle: "Selected ledger entry",
  columns: ledgerReportColumns,
  data: ledgerReportData,
  dateKey: "date",
  dateColumnKey: "date",
  amountKeys: ["debit", "credit"],
  totalKeys: ["debit", "credit"],
  expandable: true,
  actions: { print: true, delete: true },
};

export default function LedgerReportPage() {
  return <ReportListPage config={config} />;
}
