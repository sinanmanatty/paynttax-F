import type { Column } from "../Billing/NormalTable";
import ReportStatusBadge from "./ReportStatusBadge";

const formatMoney = (value: unknown) =>
  Number(value ?? 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export const chequeRegisterColumns: Column<any>[] = [
  { key: "chequeNo", label: "Cheque No" },
  { key: "chequeDate", label: "Cheque Date" },
  { key: "partyName", label: "Party Name" },
  { key: "bankName", label: "Bank" },
  { key: "type", label: "Type" },
  {
    key: "amount",
    label: "Amount",
    render: (row: any) => formatMoney(row.amount),
  },
  {
    key: "status",
    label: "Status",
    render: (row: any) => <ReportStatusBadge value={row.status} />,
  },
];

export const pdcReportColumns: Column<any>[] = [
  { key: "chequeNo", label: "Cheque No" },
  { key: "chequeDate", label: "Cheque Date" },
  { key: "partyName", label: "Party Name" },
  { key: "bankName", label: "Bank" },
  { key: "type", label: "Type" },
  {
    key: "amount",
    label: "Amount",
    render: (row: any) => formatMoney(row.amount),
  },
  { key: "dueIn", label: "Due In" },
  {
    key: "status",
    label: "Status",
    render: (row: any) => <ReportStatusBadge value={row.status} />,
  },
];
