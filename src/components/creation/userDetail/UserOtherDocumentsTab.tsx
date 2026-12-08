import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ReportListPage, { type ReportPageConfig } from "../../reports/ReportListPage";
import type { Column } from "../../Billing/NormalTable";
import { getAllQuotations } from "../../../services/billing/quotationService";
import { getAllSalesOrders } from "../../../services/billing/salesOrderService";
import { getAllDeliveryNotes } from "../../../services/billing/deliveryNoteService";
import { getAllProformas } from "../../../services/billing/proformaInvoiceService";
import { getAllPurchaseOrders } from "../../../services/inventory/purchaseOrderService";
import { getStockAdjustments } from "../../../services/inventory/stockAdjustmentService";
import { getReportErrorMessage } from "../../../services/reports/reportsService";
import { tenantToday } from "../../../utils/timezoneFormat";
import { numberLocale } from "../../../utils/currency";
import { moneyDigits } from "../../../utils/money";

export type UserOtherDocumentKind =
  | "quotation"
  | "salesOrder"
  | "deliveryNote"
  | "proforma"
  | "purchaseOrder"
  | "stockAdjustment";

type DocRow = {
  id: number;
  docNo: string;
  docDate: string;
  party: string;
  status: string;
  amount: number;
};

type KindConfig = {
  label: string;
  breadcrumbType: string;
  partyLabel: string;
  fetch: () => Promise<any>;
  toRow: (raw: any) => DocRow & { creatorId: number | null };
};

const creator = (raw: any): number | null => {
  const value = raw?.created_by_user_id ?? raw?.createdByUserId;
  return typeof value === "number" ? value : null;
};

export const USER_OTHER_DOCUMENT_KINDS: Record<UserOtherDocumentKind, KindConfig> = {
  quotation: {
    label: "Quotations",
    breadcrumbType: "quotation_report",
    partyLabel: "CUSTOMER",
    fetch: getAllQuotations,
    toRow: (r) => ({
      id: r.id, docNo: r.quotation_no, docDate: r.quotation_date, party: r.customer_name || "-",
      status: r.status, amount: Number(r.grand_total || 0), creatorId: creator(r),
    }),
  },
  salesOrder: {
    label: "Sales Orders",
    breadcrumbType: "sales_order_report",
    partyLabel: "CUSTOMER",
    fetch: getAllSalesOrders,
    toRow: (r) => ({
      id: r.id, docNo: r.order_no, docDate: r.order_date, party: r.customer_name || "-",
      status: r.status, amount: Number(r.grand_total || 0), creatorId: creator(r),
    }),
  },
  deliveryNote: {
    label: "Delivery Notes",
    breadcrumbType: "delivery_note_report",
    partyLabel: "CUSTOMER",
    fetch: getAllDeliveryNotes,
    toRow: (r) => ({
      id: r.id, docNo: r.note_no, docDate: r.note_date, party: r.customer_name || "-",
      status: r.status, amount: Number(r.grand_total || 0), creatorId: creator(r),
    }),
  },
  proforma: {
    label: "Proformas",
    breadcrumbType: "proforma_report",
    partyLabel: "CUSTOMER",
    fetch: getAllProformas,
    toRow: (r) => ({
      id: r.id, docNo: r.proforma_no, docDate: r.proforma_date, party: r.customer_name || "-",
      status: r.status, amount: Number(r.grand_total || 0), creatorId: creator(r),
    }),
  },
  purchaseOrder: {
    label: "Purchase Orders",
    breadcrumbType: "purchase_order_report",
    partyLabel: "SUPPLIER",
    fetch: getAllPurchaseOrders,
    toRow: (r) => ({
      id: r.id, docNo: r.order_no, docDate: r.order_date, party: r.supplier_name || "-",
      status: r.status, amount: Number(r.grand_total || 0), creatorId: creator(r),
    }),
  },
  stockAdjustment: {
    label: "Stock Adjustments",
    breadcrumbType: "stock_adjustment_report",
    partyLabel: "STOCK LOCATION",
    fetch: getStockAdjustments,
    toRow: (r) => ({
      id: r.id, docNo: r.adjustmentNo, docDate: r.date, party: r.stockLocation || "-",
      status: r.status, amount: Number(r.amount || 0), creatorId: creator(r),
    }),
  },
};

const dayOf = (value: unknown) => String(value ?? "").slice(0, 10);
const money = (n: number) => n.toLocaleString(numberLocale(), moneyDigits());

/**
 * Simple read-only list of one document type created by one staff user. These documents have no
 * line-level report endpoint, so the list endpoint is loaded and filtered by creator here.
 */
export default function UserOtherDocumentsTab({
  kind,
  userId,
  userName,
}: {
  kind: UserOtherDocumentKind;
  userId: number;
  userName: string;
}) {
  const cfg = USER_OTHER_DOCUMENT_KINDS[kind];
  const today = tenantToday();
  const [initialFilters] = useState(() => ({ fromDate: today, toDate: today }));
  const [all, setAll] = useState<DocRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [range, setRange] = useState<{ fromDate?: string; toDate?: string }>(initialFilters);
  const requestId = useRef(0);

  const load = useCallback(() => {
    const current = ++requestId.current;
    setLoading(true);
    setErrorMessage(null);
    cfg
      .fetch()
      .then((res) => {
        if (current !== requestId.current) return;
        const list: any[] = Array.isArray(res?.data?.data) ? res.data.data : Array.isArray(res?.data) ? res.data : [];
        setAll(list.map(cfg.toRow).filter((row) => row.creatorId === userId));
      })
      .catch((error) => {
        if (current !== requestId.current) return;
        setAll([]);
        setErrorMessage(getReportErrorMessage(error, `Failed to load ${cfg.label.toLowerCase()}`));
      })
      .finally(() => {
        if (current === requestId.current) setLoading(false);
      });
  }, [cfg, userId]);

  useEffect(() => {
    load();
  }, [load]);

  const data = useMemo(
    () =>
      all.filter((row) => {
        const day = dayOf(row.docDate);
        if (range.fromDate && day < range.fromDate) return false;
        if (range.toDate && day > range.toDate) return false;
        return true;
      }),
    [all, range],
  );

  const columns: Column<any>[] = [
    { key: "docNo", label: "DOCUMENT NO" },
    { key: "docDate", label: "DATE", render: (row: DocRow) => dayOf(row.docDate) },
    { key: "party", label: cfg.partyLabel },
    { key: "status", label: "STATUS" },
    { key: "amount", label: "AMOUNT", align: "right", render: (row: DocRow) => money(row.amount) },
  ];

  const config: ReportPageConfig = {
    embedded: true,
    breadcrumbType: cfg.breadcrumbType,
    title: `${cfg.label} - ${userName}`,
    subtitle: `Created by ${userName}`,
    subtitleSingle: `Created by ${userName}`,
    columns,
    data,
    dateKey: "docDate",
    dateColumnKey: "docDate",
    amountKeys: ["amount"],
    totalKeys: ["amount"],
    initialFilters,
    serverDateFilter: true,
    onFilterChange: (filters) => setRange({ fromDate: filters?.fromDate || undefined, toDate: filters?.toDate || undefined }),
    loading,
    loadingMessage: `Loading ${cfg.label.toLowerCase()}...`,
    errorMessage,
    emptyMessage: `No ${cfg.label.toLowerCase()} by this user in the selected dates.`,
    expandable: false,
    actions: { print: true },
  };

  return <ReportListPage config={config} />;
}
