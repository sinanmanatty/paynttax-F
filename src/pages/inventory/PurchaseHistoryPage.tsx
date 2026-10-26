import { useEffect, useState } from "react";

import Breadcrumb from "../../components/common/Breadcrumb";
import { NEUTRAL_FALLBACK_CURRENCY } from "../../utils/currencyFromCountry";
import ModuleTabs from "../../components/common/ModuleTabs";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import Layout from "../../components/layout/Layout";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import PrinterTypeDialog from "../../components/print/PrinterTypeDialog";
import type { PrintMode } from "../../context/PrintSettingsContext";

import {
  purchaseColumns,
  type PurchaseRow,
} from "../../components/columns/purchaseColumns";
import {
  getAllPurchases,
  type PurchaseOut,
} from "../../services/inventory/purchaseService";
import { getProducts } from "../../services/creations/productService";
import { useTableFilter } from "../../components/hooks/useTableFilter";
import { usePrintModal } from "../../context/PrintModalContext";
import { createBasePrintSnapshot } from "../../utils/printCompanyProfile";
import { getPrintablePaymentMode } from "../../utils/printBankDetails";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function fmtDate(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Backend now always resolves a real currency for every purchase (fresh
// doc, or legacy-row fallback) -- neutral last resort, not "INR".
function fmtMoney(n: number, currency = NEUTRAL_FALLBACK_CURRENCY): string {
  return `${currency} ${n.toFixed(2)}`;
}

function localDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function isoDate(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 10);
  return localDate(date);
}

function filterPurchasesByDate(
  rows: PurchaseOut[],
  filters?: { fromDate?: string; toDate?: string } | null,
) {
  const fromDate = filters?.fromDate;
  const toDate = filters?.toDate;
  if (!fromDate && !toDate) return rows;

  return rows.filter((purchase) => {
    const purchaseDate = isoDate(purchase.purchase_date || purchase.created_at);
    if (!purchaseDate) return false;
    if (fromDate && purchaseDate < fromDate) return false;
    if (toDate && purchaseDate > toDate) return false;
    return true;
  });
}

// ─── Map real Purchase → PurchaseRow (info + details for expanded panel) ─────
// barcodeById: product_id -> {barcode, barcode_source} — items only snapshot
// product_name/product_code at purchase time, never barcode, so this always
// reflects the product's current barcode/source (same convention as every
// other barcode-consuming view).

function mapPurchase(
  p: PurchaseOut,
  barcodeById: Map<number, { barcode: string | null; barcode_source: string | null }>,
): PurchaseRow {
  const currency = p.currency || NEUTRAL_FALLBACK_CURRENCY;

  return {
    id: p.id,
    invoice: p.purchase_no,
    supplier: p.supplier_name || `Supplier #${p.supplier_id}`,
    date: fmtDate(p.purchase_date || p.created_at),
    total: fmtMoney(p.sub_total, currency),
    vat: fmtMoney(p.tax_amount, currency),
    discount: fmtMoney(p.discount_amount ?? 0, currency),
    adjustment: fmtMoney(p.adjustment_amount ?? 0, currency),
    grand: fmtMoney(p.grand_total, currency),
    status: (p.status || "completed").toUpperCase(),
    canEdit: p.can_edit !== false,

    // ── Info panel (left-side label/value pairs) ──────────────────────────
    info: [
      { label: "Invoice No", value: p.purchase_no },
      { label: "Supplier", value: p.supplier_name || "—" },
      {
        label: "Purchase Date",
        value: fmtDate(p.purchase_date || p.created_at),
      },
      { label: "Invoice No", value: p.invoice_number || "—" },
      { label: "Invoice Date", value: fmtDate(p.invoice_date) },
      { label: "Payment Mode", value: p.payment_method || "—" },
      { label: "Tax Mode", value: p.tax_mode || "—" },
      { label: "Currency", value: currency },
      { label: "PO Reference", value: p.purchase_order_no || "—" },
      { label: "Sub Total", value: fmtMoney(p.sub_total, currency) },
      { label: "Tax Amount", value: fmtMoney(p.tax_amount, currency) },
      { label: "Discount", value: fmtMoney(p.discount_amount, currency) },
      { label: "Adjustment", value: fmtMoney(p.adjustment_amount, currency) },
      { label: "Grand Total", value: fmtMoney(p.grand_total, currency) },
      ...(p.narration ? [{ label: "Narration", value: p.narration }] : []),
    ],

    // ── Details panel (item rows table) ──────────────────────────────────
    details: p.items.map((item) => ({
      date: fmtDate(p.purchase_date || p.created_at),
      product: item.product_name,
      code: item.product_code || "—",
      barcode: barcodeById.get(item.product_id)?.barcode || "—",
      barcodeSource: barcodeById.get(item.product_id)?.barcode_source || "—",
      qty: String(item.qty),
      unit: item.unit || "Nos",
      rate: fmtMoney(item.rate, currency),
      dis: `${item.discount_pct}%`,
      tax: `${item.tax_pct}%`,
      total: fmtMoney(item.amount, currency),
      vat: fmtMoney(item.tax_amt, currency),
      net: fmtMoney(item.total, currency),
      inventoryUnits: item.inventory_units || [],
    })),

    // Full source record — the Print action builds its snapshot from this
    // (raw numbers/percentages), not from the formatted strings above.
    _raw: p,
  };
}

// ─── Reprint: build the same "purchase" print-snapshot shape the create
// page's buildPrintSnapshot() produces (see PurchasePage.tsx), but sourced
// from a persisted PurchaseOut instead of live form state. Reuses the same
// createBasePrintSnapshot/getPrintablePaymentMode helpers and the same
// openPrintForm("purchase", ...) call so reprints render through the exact
// same Purchase Invoice print flow a fresh purchase uses. ──────────────────
async function buildReprintSnapshot(purchase: PurchaseOut) {
  // Same yyyy-mm-dd shape the create flow (PurchasePage) puts in
  // invoiceDate -- never the raw ISO/UTC timestamp from the API.
  const invoiceDate = isoDate(purchase.purchase_date || purchase.created_at);
  const base = await createBasePrintSnapshot({
    documentTitle: "Purchase Invoice",
    invoiceNo: purchase.purchase_no,
    invoiceDate,
    dueDate: invoiceDate,
  });

  return {
    ...base,
    // Party slot is the supplier here, not a customer — same convention
    // PurchasePage.tsx's buildPrintSnapshot uses (template prop names stay
    // customerName/customerAddress for both sales and purchase documents).
    customerName: purchase.supplier_name || "",
    customerPhone: purchase.phone || "",
    partyLabel: "Supplier" as const,
    paymentMode: getPrintablePaymentMode(
      { payment_method: purchase.payment_method },
      "CREDIT",
    ),
    salesman: "",
    items: purchase.items.map((item) => ({
      name: item.product_name,
      // Same source as the create flow (PurchasePage: specification);
      // product code is only a last-resort fallback.
      description: item.specification || item.product_code || "",
      qty: item.qty,
      price: item.rate,
      tax: item.tax_pct,
      total: item.amount,
    })),
    subtotal: purchase.sub_total,
    taxAmount: purchase.tax_amount,
    discount: purchase.discount_amount,
    total: purchase.grand_total,
    amountInWords: "",
    terms: purchase.narration || "",
  };
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function PurchaseHistoryPage() {
  const today = localDate(new Date());
  const [initialFilters] = useState(() => ({ fromDate: today, toDate: today }));
  const [purchases, setPurchases] = useState<PurchaseRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [barcodeById, setBarcodeById] = useState<
    Map<number, { barcode: string | null; barcode_source: string | null }>
  >(new Map());
  const { openPrintForm } = usePrintModal();
  const [printRow, setPrintRow] = useState<PurchaseRow | null>(null);

  // Product barcode/source loaded once — item rows never carry barcode
  // themselves, only a product_id to look it up by.
  useEffect(() => {
    getProducts()
      .then((res) => {
        const products: any[] = res?.data?.data ?? [];
        setBarcodeById(
          new Map(
            products.map((p) => [
              p.id,
              { barcode: p.barcode ?? null, barcode_source: p.barcode_source ?? null },
            ]),
          ),
        );
      })
      .catch(() => setBarcodeById(new Map()));
  }, []);

  // ── Load all purchases on mount ───────────────────────────────────────────
  const loadPurchases = (filters?: { fromDate?: string; toDate?: string } | null) => {
    setLoading(true);
    getAllPurchases({
      from_date: filters?.fromDate,
      to_date: filters?.toDate,
    })
      .then((res) => {
        const raw: PurchaseOut[] = res?.data?.data ?? [];
        setPurchases(
          filterPurchasesByDate(raw, filters).map((p) => mapPurchase(p, barcodeById)),
        );
      })
      .catch(() => setPurchases([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadPurchases(initialFilters);
    // Re-runs once the product barcode map lands (it starts empty) so the
    // Barcode/Source columns don't stay stuck on placeholders after mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFilters, barcodeById]);

  // ── Table filter (column search) ──────────────────────────────────────────
  const { filteredData, applyFilter } = useTableFilter(purchases);

  const handleSelectedPrint = async (printMode: PrintMode) => {
    if (!printRow?._raw) {
      setPrintRow(null);
      return;
    }

    openPrintForm("purchase", {
      ...(await buildReprintSnapshot(printRow._raw as PurchaseOut)),
      _printMode: printMode,
    });
    setPrintRow(null);
  };

  const filterColumns = purchaseColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  return (
    <Layout>
      <div className="space-y-2">
        <Breadcrumb type="purchase_report" />
        <ModuleTabs type="inventory" />

        <div className="bg-white rounded-xl shadow">
          <BillingHeaderCard type="purchase_report" />

          {/* SEARCH + DATE FILTER */}
          <SearchAndNavigateRow
            columns={filterColumns}
            showDate
            initialFromDate={initialFilters.fromDate}
            initialToDate={initialFilters.toDate}
            onFilter={(filters) => {
              // Date filter → re-fetch from backend with date params
              if (filters?.fromDate || filters?.toDate) {
                loadPurchases(filters);
              } else if (!filters) {
                loadPurchases(initialFilters);
              } else {
                // Column text filter → client-side via useTableFilter
                applyFilter({ ...filters, dateKey: "date" });
              }
            }}
          />

          <div className="p-4 space-y-4">
            {loading ? (
              <div className="py-10 text-center text-gray-400 text-sm">
                Loading purchase report...
              </div>
            ) : (
              <NormalTable
                columns={purchaseColumns}
                data={filteredData}
                expandable
                pagination={true}
                showTotal
                totalKeys={["total", "vat", "discount", "adjustment", "grand"]}
                // Cancelled purchases have no financial effect: keep them
                // listed but out of the footer totals.
                excludeFromTotals={(row) => row.status === "CANCELLED"}
                actions={{
                  print: true,
                  edit: false,
                  delete: false,
                }}
                onActionClick={(type, row) => {
                  if (type === "print") setPrintRow(row);
                }}
              />
            )}
          </div>
        </div>
      </div>

      <PrinterTypeDialog
        open={Boolean(printRow)}
        onClose={() => setPrintRow(null)}
        onSelect={handleSelectedPrint}
      />
    </Layout>
  );
}
