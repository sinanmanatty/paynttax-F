import type { Column } from "../Billing/NormalTable";
import type { PurchaseReturnReportRow } from "../../types/reportsPageType";
import { currencyDecimals } from "../../utils/money";

const formatReportMoney = (value: unknown) =>
  (Number(value ?? 0) || 0).toFixed(currencyDecimals());

export const purchaseReturnReportColumns: Column<PurchaseReturnReportRow>[] = [
  { key: "purchaseReturnNo", label: "PURCHASE RETURN NO", sortable: true },
  {
    key: "purchaseReturnDate",
    label: "PURCHASE RETURN DATE",
    sortable: true,
    render: (row) => <span className="whitespace-nowrap">{row.purchaseReturnDate || "-"}</span>,
  },
  {
    key: "createdTime",
    label: "CREATED TIME",
    sortable: true,
    render: (row) => <span className="whitespace-nowrap">{row.createdTime || "-"}</span>,
  },
  { key: "invoiceNo", label: "INVOICE NO", sortable: true },
  {
    key: "invoiceDate",
    label: "INVOICE DATE",
    sortable: true,
    render: (row) => <span className="whitespace-nowrap">{row.invoiceDate || "-"}</span>,
  },
  { key: "supplierName", label: "SUPPLIER NAME", sortable: true },
  { key: "stockLocation", label: "STOCK LOCATION", sortable: true },
  { key: "payMode", label: "PAY MODE", sortable: true },
  {
    key: "netValue",
    label: "NET VALUE",
    align: "right",
    sortable: true,
    render: (row) => formatReportMoney(row.netValue),
    renderTotal: (total) => formatReportMoney(total),
  },
  {
    key: "taxAmount",
    label: "TAX AMOUNT",
    align: "right",
    sortable: true,
    render: (row) => formatReportMoney(row.taxAmount),
    renderTotal: (total) => formatReportMoney(total),
  },
  {
    key: "netAmount",
    label: "NET AMOUNT",
    align: "right",
    sortable: true,
    render: (row) => formatReportMoney(row.netAmount),
    renderTotal: (total) => formatReportMoney(total),
  },
];
