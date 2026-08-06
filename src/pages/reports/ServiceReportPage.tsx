import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import {
  serviceReportColumns,
  type ServiceReportRow,
} from "../../components/columns/serviceReportColumns";

const STORAGE_KEY = "paynttax.serviceInvoices";

const localDate = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const displayDate = (value: string) => {
  if (!value) return "";
  const [year, month, day] = value.split("T")[0].split("-");
  return year && month && day ? `${day}-${month}-${year}` : value;
};

const isoDate = (value: string) => {
  if (!value) return "";
  const [year, month, day] = value.split("T")[0].split("-");
  return year && month && day ? `${year}-${month}-${day}` : value;
};

const readServiceInvoices = () => {
  try {
    const rows = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
};

const buildRows = (): ServiceReportRow[] =>
  readServiceInvoices().map((invoice: any) => ({
    id: Number(invoice.id || 0),
    invoiceNo: String(invoice.invoice_no || "-"),
    invoiceDate: displayDate(String(invoice.invoice_date || "")),
    customerName: String(invoice.customer_name || "-"),
    payMode: String(invoice.payment_method || "-").toUpperCase(),
    netValue: Number(invoice.sub_total || 0),
    taxAmount: Number(invoice.tax_amount || 0),
    netAmount: Number(invoice.grand_total || 0),
    info: [
      { label: "Invoice No", value: String(invoice.invoice_no || "-") },
      { label: "Invoice Date", value: displayDate(String(invoice.invoice_date || "")) },
      { label: "Customer Name", value: String(invoice.customer_name || "-") },
      { label: "TRN No", value: String(invoice.trn_no || "-") },
      { label: "Phone Number", value: String(invoice.phone || "-") },
      { label: "Email", value: String(invoice.email || "-") },
      { label: "Payment Mode", value: String(invoice.payment_method || "-").toUpperCase() },
      { label: "Net Value", value: `${Number(invoice.sub_total || 0).toFixed(2)} INR` },
      { label: "Tax Amount", value: `${Number(invoice.tax_amount || 0).toFixed(2)} INR` },
      { label: "Net Amount", value: `${Number(invoice.grand_total || 0).toFixed(2)} INR` },
    ],
    details: (invoice.items || []).map((item: any, index: number) => ({
      slNo: index + 1,
      itemCode: item.product_code || "-",
      itemName: item.product_name || "-",
      scope: item.scope || item.specification || "-",
      qty: Number(item.qty || 0),
      rate: Number(item.rate || 0).toFixed(2),
      tax: `${Number(item.tax_pct || 0).toFixed(2)}%`,
      taxAmount: Number(item.tax_amt || 0).toFixed(2),
      netAmount: Number(item.total || 0).toFixed(2),
    })),
  })) as ServiceReportRow[];

const filterRowsByDate = (
  rows: ServiceReportRow[],
  filters?: { fromDate?: string; toDate?: string } | null,
) => {
  const from = filters?.fromDate || "";
  const to = filters?.toDate || "";
  if (!from && !to) return rows;

  return rows.filter((row) => {
    const date = isoDate(row.invoiceDate.split("-").reverse().join("-"));
    if (from && date < from) return false;
    if (to && date > to) return false;
    return true;
  });
};

export default function ServiceReportPage() {
  const navigate = useNavigate();
  const today = localDate(new Date());
  const [initialFilters] = useState(() => ({ fromDate: today, toDate: today }));
  const [data, setData] = useState<ServiceReportRow[]>([]);

  const loadServiceReport = (filters?: { fromDate?: string; toDate?: string } | null) => {
    setData(filterRowsByDate(buildRows(), filters));
  };

  useEffect(() => {
    loadServiceReport(initialFilters);
  }, [initialFilters]);

  const config: ReportPageConfig = {
    breadcrumbType: "service_report",
    title: "Service Report",
    subtitle: "Keep track of the Service invoices",
    subtitleSingle: "Selected service invoice",
    columns: serviceReportColumns,
    data,
    dateKey: "invoiceDate",
    dateColumnKey: "invoiceDate",
    amountKeys: ["netValue", "taxAmount", "netAmount"],
    totalKeys: ["netValue", "taxAmount", "netAmount"],
    initialFilters,
    serverDateFilter: true,
    onFilterChange: loadServiceReport,
    createRoute: "/billing/service",
    expandable: true,
    actions: { print: true },
    onActionClick: (type) => {
      if (type === "create") navigate("/billing/service");
    },
  };

  return <ReportListPage config={config} />;
}
