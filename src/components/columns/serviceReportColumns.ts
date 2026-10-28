import type { Column } from "../Billing/NormalTable";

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

export const serviceReportColumns: Column<ServiceReportRow>[] = [
  { key: "invoiceNo", label: "Invoice No" },
  { key: "invoiceDate", label: "Invoice Date" },
  { key: "customerName", label: "Customer Name" },
  { key: "services", label: "Services" },
  { key: "payMode", label: "Pay Mode" },
  { key: "paymentStatus", label: "Payment Status" },
  { key: "taxableValue", label: "Taxable Value" },
  { key: "taxAmount", label: "Tax Amount" },
  { key: "netAmount", label: "Net Amount" },
];
