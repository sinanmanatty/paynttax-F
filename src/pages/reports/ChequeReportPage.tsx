import { useEffect, useState } from "react";

import ReportListPage, {
  type ReportPageConfig,
} from "../../components/reports/ReportListPage";
import {
  chequeRegisterColumns,
  pdcReportColumns,
} from "../../components/reports/chequeReportColumns";
import {
  getChequeRegisterReport,
  getPdcReport,
  getReportErrorMessage,
} from "../../services/reports/reportsService";

type ChequeReportKind = "cheque-register" | "pdc";

const localDate = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const formatMoney = (value: unknown) =>
  Number(value ?? 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const buildInfo = (row: any) => [
  { label: "Cheque No", value: row.chequeNo || "-" },
  { label: "Cheque Date", value: row.chequeDate || "-" },
  { label: "Party Name", value: row.partyName || "-" },
  { label: "Bank", value: row.bankName || "-" },
  { label: "Type", value: row.type || "-" },
  { label: "Amount", value: `${formatMoney(row.amount)} INR` },
  { label: "Status", value: row.status || "-" },
  { label: "Due In", value: row.dueIn || "-" },
  { label: "Voucher No", value: row.voucherNo || "-" },
  { label: "Voucher Date", value: row.voucherDate || "-" },
  { label: "Voucher Type", value: row.voucherType || "-" },
  { label: "Reference No", value: row.referenceNo || "-" },
  { label: "Payment Mode", value: row.paymentMode || "-" },
  { label: "Source Type", value: row.sourceType || "-" },
  { label: "PDC Cheque", value: row.pdcCheque ? "Yes" : "No" },
  { label: "Created Date", value: row.createdDate || "-" },
  { label: "Created Time", value: row.createdTime || "-" },
  { label: "Created By", value: row.createdBy || "-" },
  { label: "Created Role", value: row.createdByRole || "-" },
  { label: "Narration", value: row.narration || "-" },
];

const buildDetails = (row: any) =>
  (Array.isArray(row.lines) ? row.lines : []).map((line: any, index: number) => ({
    slNo: index + 1,
    ledgerName: line.ledgerName || "-",
    entryType: line.entryType || "-",
    debit: formatMoney(line.debit),
    credit: formatMoney(line.credit),
    narration: line.narration || "-",
  }));

const mapRows = (rows: any[]) =>
  rows.map((row) => ({
    ...row,
    info: buildInfo(row),
    details: buildDetails(row),
  }));

export default function ChequeReportPage({ kind }: { kind: ChequeReportKind }) {
  const today = localDate(new Date());
  const [initialFilters] = useState(() => ({ fromDate: today, toDate: today }));
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isPdc = kind === "pdc";

  const loadReport = (filters?: { fromDate?: string; toDate?: string } | null) => {
    setErrorMessage(null);
    setLoading(true);
    const loader = isPdc ? getPdcReport : getChequeRegisterReport;
    loader({
      from_date: filters?.fromDate || undefined,
      to_date: filters?.toDate || undefined,
    })
      .then((rows) => setData(mapRows(rows || [])))
      .catch((error) => {
        setData([]);
        setErrorMessage(
          getReportErrorMessage(
            error,
            isPdc ? "Failed to load PDC report" : "Failed to load cheque register",
          ),
        );
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadReport(initialFilters);
  }, [initialFilters, isPdc]);

  const config: ReportPageConfig = {
    breadcrumbType: isPdc ? "pdc_report" : "cheque_register_report",
    title: isPdc ? "PDC Report" : "Cheque Register",
    subtitle: isPdc
      ? "Post-dated cheques for the selected period"
      : "Received and issued cheques for the selected period",
    subtitleSingle: isPdc ? "Selected PDC" : "Selected cheque",
    columns: isPdc ? pdcReportColumns : chequeRegisterColumns,
    data,
    dateKey: "chequeDate",
    dateColumnKey: "chequeDate",
    amountKeys: ["amount"],
    totalKeys: ["amount"],
    expandable: true,
    actions: { print: true },
    initialFilters,
    serverDateFilter: true,
    onFilterChange: loadReport,
    loading,
    loadingMessage: isPdc ? "Loading PDC report..." : "Loading cheque register...",
    errorMessage,
  };

  return <ReportListPage config={config} />;
}
