import { useEffect, useState } from "react";

import Layout from "../../components/layout/Layout";
import ReportListPage, {
  type ReportPageConfig,
} from "../../components/reports/ReportListPage";
import {
  kotReportColumns,
  type KotReportItem,
  type KotReportRow,
} from "../../components/columns/kotReportColumns";
import { getKots } from "../../services/creations/kotMasterService";
import { getResponseList } from "../../utils/apiResponse";

type KotApiRow = {
  id?: number;
  kot_no?: string | null;
  kot_date?: string | null;
  table_name?: string | null;
  table_no?: string | null;
  order_type_name?: string | null;
  status?: string | null;
  customer_name?: string | null;
  phone?: string | null;
  employee_name?: string | null;
  floor_name?: string | null;
  section_name?: string | null;
  sub_total?: number | null;
  tax_amount?: number | null;
  grand_total?: number | null;
  narration?: string | null;
  items?: KotApiItem[];
};

type KotApiItem = {
  id?: number;
  product_name?: string | null;
  product_code?: string | null;
  qty?: number | string | null;
  unit?: string | null;
  rate?: number | string | null;
  total?: number | string | null;
  amount?: number | string | null;
};

function toDateOnly(value?: string | null) {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value.split("T")[0] || value;

  return date.toISOString().slice(0, 10);
}

function toTimeOnly(value?: string | null) {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "-";

  return date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function toNumber(value: number | string | null | undefined) {
  const numberValue = Number(value ?? 0);
  return Number.isFinite(numberValue) ? numberValue : 0;
}

function normalizeKotItem(item: KotApiItem): KotReportItem {
  return {
    id: item.id,
    productName: item.product_name || "Item",
    productCode: item.product_code || "-",
    qty: item.qty ?? 0,
    unit: item.unit || "",
    rate: toNumber(item.rate),
    total: toNumber(item.total ?? item.amount),
  };
}

function normalizeKot(row: KotApiRow): KotReportRow {
  const items = (row.items ?? []).map(normalizeKotItem);
  const kotDate = toDateOnly(row.kot_date);
  const createdTime = toTimeOnly(row.kot_date);
  const tableName = row.table_name || row.table_no || "-";
  const orderType = row.order_type_name || "-";
  const kotStatus = row.status || "-";
  const subTotal = toNumber(row.sub_total);
  const taxAmount = toNumber(row.tax_amount);
  const grandTotal = toNumber(row.grand_total);

  return {
    id: row.id ?? 0,
    kotNo: row.kot_no || "-",
    kotDate,
    tableName,
    orderType,
    kotStatus,
    createdTime,
    customerName: row.customer_name || "Cash Sale",
    phone: row.phone || "-",
    employeeName: row.employee_name || "-",
    floorName: row.floor_name || "-",
    sectionName: row.section_name || "-",
    subTotal,
    taxAmount,
    grandTotal,
    narration: row.narration || "-",
    itemCount: items.length,
    items,
    info: [
      { label: "KOT No", value: row.kot_no || "-" },
      { label: "KOT Date", value: kotDate || "-" },
      { label: "Created Time", value: createdTime },
      { label: "Status", value: kotStatus },
      { label: "Order Type", value: orderType },
      { label: "Table", value: tableName },
      { label: "Floor", value: row.floor_name || "-" },
      { label: "Section", value: row.section_name || "-" },
      { label: "Customer", value: row.customer_name || "Cash Sale" },
      { label: "Phone", value: row.phone || "-" },
      { label: "Employee / Waiter", value: row.employee_name || "-" },
      { label: "Total Items", value: String(items.length) },
      { label: "Sub Total", value: formatAmount(subTotal) },
      { label: "Tax Amount", value: formatAmount(taxAmount) },
      { label: "Grand Total", value: formatAmount(grandTotal) },
      { label: "Narration", value: row.narration || "-" },
    ],
    details: items.map((item, index) => ({
      siNo: String(index + 1),
      itemName: item.productName,
      code: item.productCode,
      quantity: `${item.qty} ${item.unit}`.trim(),
      rate: formatAmount(item.rate),
      netAmount: formatAmount(item.total),
    })),
  };
}

function formatAmount(value: number) {
  return value.toFixed(2);
}

export default function KotReportPage() {
  const [data, setData] = useState<KotReportRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getKots()
      .then((response) =>
        setData(getResponseList<KotApiRow>(response).map(normalizeKot)),
      )
      .catch(() => setData([]))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Layout>Loading KOT report...</Layout>;

  const config: ReportPageConfig = {
    breadcrumbType: "kot_report",
    title: "KOT Report",
    subtitle: "KOT Report",
    columns: kotReportColumns,
    data,
    dateKey: "kotDate",
    dateColumnKey: "kotDate",
    expandable: true,
    actions: { print: true },
  };

  return <ReportListPage config={config} />;
}
