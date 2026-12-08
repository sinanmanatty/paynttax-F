import { formatTimeInTenantTz } from "../../utils/timezoneFormat";
import { useEffect, useMemo, useState } from "react";

import ReportListPage, {
  type ReportPageConfig,
} from "../../components/reports/ReportListPage";
import {
  kotReportColumns,
  type KotReportItem,
  type KotReportRow,
} from "../../components/columns/kotReportColumns";
import { getKots } from "../../services/creations/kotMasterService";
import { getReportErrorMessage } from "../../services/reports/reportsService";
import { getResponseList } from "../../utils/apiResponse";
import { toLocalDateInput } from "../../utils/localDate";
import { currencyDecimals } from "../../utils/money";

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

  // If the value is already a plain "YYYY-MM-DD..." string with no timezone
  // info, treat it as a local calendar date and take the date part directly
  // rather than round-tripping through Date/toISOString (which reinterprets
  // it in UTC and can shift the day for timezones ahead of UTC).
  if (/^\d{4}-\d{2}-\d{2}/.test(value)) return value.split("T")[0];

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value.split("T")[0] || value;

  return toLocalDateInput(date);
}

function toTimeOnly(value?: string | null) {
  if (!value) return "-";

  // Company timezone (Admin.timezone), not browser-local time.
  return formatTimeInTenantTz(value);
}

function toNumber(value: number | string | null | undefined) {
  const numberValue = Number(value ?? 0);
  return Number.isFinite(numberValue) ? numberValue : 0;
}

function localDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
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
  return value.toFixed(currencyDecimals());
}

export default function KotReportPage() {
  const [data, setData] = useState<KotReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const today = localDate(new Date());
  const [activeFilters, setActiveFilters] = useState<{ fromDate?: string; toDate?: string } | null>({
    fromDate: today,
    toDate: today,
  });
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    setErrorMessage(null);
    getKots()
      .then((response) =>
        setData(getResponseList<KotApiRow>(response).map(normalizeKot)),
      )
      .catch((error) => {
        setData([]);
        setErrorMessage(getReportErrorMessage(error, "Failed to load KOT report"));
      })
      .finally(() => setLoading(false));
  }, []);

  const filteredData = useMemo(() => {
    if (!activeFilters?.fromDate && !activeFilters?.toDate) return data;

    return data.filter((row) => {
      const rowDate = row.kotDate || "";
      if (activeFilters?.fromDate && rowDate < activeFilters.fromDate) return false;
      if (activeFilters?.toDate && rowDate > activeFilters.toDate) return false;
      return true;
    });
  }, [activeFilters, data]);

  const config: ReportPageConfig = {
    breadcrumbType: "kot_report",
    title: "KOT Report",
    subtitle: "KOT Report",
    columns: kotReportColumns,
    data: filteredData,
    dateKey: "kotDate",
    dateColumnKey: "kotDate",
    initialFilters: activeFilters ?? undefined,
    onFilterChange: (filters) => setActiveFilters(filters),
    expandable: true,
    actions: { print: true },
    loading,
    loadingMessage: "Loading KOT report...",
    errorMessage,
  };

  return <ReportListPage config={config} />;
}
