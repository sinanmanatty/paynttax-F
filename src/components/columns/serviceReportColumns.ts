import type { Column } from "../Billing/NormalTable";
import { currencyDecimals } from "../../utils/money";

export type ServiceReportRow = {
  id: number;
  invoiceNo: string;
  invoiceDate: string;
  customerName: string;
  services: string;
  payMode: string;
  paymentStatus: string;
  taxableValue: number;
  taxAmount: number;
  netAmount: number;
};

const reportMoney = (value: unknown) => (Number(value ?? 0) || 0).toFixed(currencyDecimals());

export const serviceReportColumns: Column<ServiceReportRow>[] = [
  { key: "invoiceNo", label: "Invoice No" },
  { key: "invoiceDate", label: "Invoice Date" },
  { key: "customerName", label: "Customer Name" },
  { key: "services", label: "Services" },
  { key: "payMode", label: "Pay Mode" },
  { key: "paymentStatus", label: "Payment Status" },
  { key: "taxableValue", label: "Taxable Value", render: (row) => reportMoney(row.taxableValue), renderTotal: (total) => reportMoney(total) },
  { key: "taxAmount", label: "Tax Amount", render: (row) => reportMoney(row.taxAmount), renderTotal: (total) => reportMoney(total) },
  { key: "netAmount", label: "Net Amount", render: (row) => reportMoney(row.netAmount), renderTotal: (total) => reportMoney(total) },
];
