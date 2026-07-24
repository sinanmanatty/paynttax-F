import type { Column } from "../Billing/NormalTable";
import ReportStatusBadge from "../reports/ReportStatusBadge";

export type KotReportRow = {
  id: number;
  kotNo: string;
  kotDate: string;
  tableName: string;
  orderType: string;
  kotStatus: string;
  createdTime: string;
  customerName: string;
  phone: string;
  employeeName: string;
  floorName: string;
  sectionName: string;
  subTotal: number;
  taxAmount: number;
  grandTotal: number;
  narration: string;
  itemCount: number;
  items: KotReportItem[];
  info?: { label: string; value: string }[];
  details?: {
    siNo: string;
    itemName: string;
    code: string;
    quantity: string;
    rate: string;
    netAmount: string;
  }[];
};

export type KotReportItem = {
  id?: number;
  productName: string;
  productCode: string;
  qty: number | string;
  unit: string;
  rate: number;
  total: number;
};

export const kotReportColumns: Column<KotReportRow>[] = [
  {
    key: "kotNo",
    label: "KOT No",
  },
  {
    key: "kotDate",
    label: "KOT Date",
    render: (row) => (row.kotDate ? new Date(row.kotDate).toLocaleDateString() : "-"),
  },
  {
    key: "tableName",
    label: "Table Name",
  },
  {
    key: "orderType",
    label: "Order Type",
  },
  {
    key: "kotStatus",
    label: "KOT Status",
    render: (row) => <ReportStatusBadge value={row.kotStatus} />,
  },
];
