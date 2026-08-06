import type { Column } from "../Billing/NormalTable";

export type ServiceReportRow = {
  id: number;
  invoiceNo: string;
  invoiceDate: string;
  customerName: string;
  payMode: string;
  netValue: number;
  taxAmount: number;
  netAmount: number;
};

export const serviceReportColumns: Column<ServiceReportRow>[] = [
  { key: "invoiceNo", label: "Invoice No" },
  { key: "invoiceDate", label: "Invoice Date" },
  { key: "customerName", label: "Customer Name" },
  { key: "payMode", label: "Pay Mode" },
  { key: "netValue", label: "Net Value" },
  { key: "taxAmount", label: "Tax Amount" },
  { key: "netAmount", label: "Net Amount" },
];
