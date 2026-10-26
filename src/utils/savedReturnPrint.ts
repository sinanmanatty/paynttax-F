// Saved Sales Return / Purchase Return -> invoice-shaped print snapshot, for
// the read-only Returns History reprint (includes cancelled returns, which
// the return reports exclude). Everything is taken from the saved record:
// stored line amounts, stored totals, stored status. Nothing is recalculated.
import type { PrintCompanyProfile } from "./printCompanyProfile";
import { printableDate } from "./savedInvoicePrint";

export type ReturnKind = "sales" | "purchase";

export type SavedReturn = {
  id: number;
  return_no: string;
  return_date?: string | null;
  status?: string | null;
  currency?: string | null;
  purchase_id?: number | null;
  customer_name?: string | null;
  supplier_name?: string | null;
  phone?: string | null;
  source_type?: string | null;
  source_no?: string | null;
  receipt_no?: string | null;
  sub_total?: number | null;
  tax_amount?: number | null;
  discount_amount?: number | null;
  grand_total?: number | null;
  narration?: string | null;
  items?: any[] | null;
};

type Base = Pick<
  PrintCompanyProfile,
  "companyName" | "companyAddress" | "companyPhone" | "trn" | "currencySymbol" | "country"
>;

export const RETURN_PRINT_TYPE: Record<ReturnKind, "sales_return" | "purchase_return"> = {
  sales: "sales_return",
  purchase: "purchase_return",
};

const num = (value: unknown) => Number(value ?? 0) || 0;

export const returnPartyName = (kind: ReturnKind, ret: SavedReturn) =>
  (kind === "sales" ? ret.customer_name : ret.supplier_name) || "";

export function buildSavedReturnPrintSnapshot(kind: ReturnKind, ret: SavedReturn, base: Base) {
  const isSales = kind === "sales";
  const date = printableDate(ret.return_date);
  const referenceNo = String((isSales ? ret.source_no : ret.receipt_no) ?? "").trim();
  const referenceLabel = isSales
    ? ret.source_type === "delivery_note"
      ? "Original Delivery Note"
      : "Original Invoice"
    : "Original Purchase";

  return {
    ...base,
    // The return's own stored currency wins. Purchase returns store none; the
    // caller (ReturnHistory) fills `currency` from the ORIGINAL linked
    // purchase's saved currency, like the Purchase Return report does. Only
    // when that is unavailable (supplier-only return with no purchase, purchase
    // not readable, or purchase has no currency) does this fall back to the
    // tenant's current currency - the same fallback the report uses.
    currencySymbol: ret.currency || base.currencySymbol,
    documentTitle: isSales ? "Sales Return" : "Purchase Return",
    numberLabel: "Return No",
    invoiceNo: ret.return_no,
    invoiceDate: date,
    dueDate: date,
    ...(referenceNo ? { referenceLabel, referenceNo } : {}),
    documentStatus: ret.status || "",
    partyLabel: isSales ? ("Customer" as const) : ("Supplier" as const),
    customerName: returnPartyName(kind, ret),
    customerPhone: ret.phone || "",
    customerAddress: "",
    paymentMode: "",
    salesman: "",
    items: (Array.isArray(ret.items) ? ret.items : []).map((item) => {
      const discount = num(isSales ? item.discount_amt : item.discount_amount);
      const tax = num(isSales ? item.tax_amt : item.tax_amount);
      return {
        name: item.product_name || "-",
        description: item.specification || "",
        qty: num(item.qty),
        price: num(item.rate),
        tax: num(item.tax_pct),
        // Saved line value net of the line discount (same as the report rows).
        total: num(item.amount) - discount,
        ...(isSales && item.taxable_base != null
          ? { taxableAmount: num(item.taxable_base), taxAmount: tax }
          : {}),
      };
    }),
    // Saved header amounts: gross, discount, tax and the saved grand total.
    subtotal: num(ret.sub_total),
    taxAmount: num(ret.tax_amount),
    discount: num(ret.discount_amount),
    total: num(ret.grand_total),
    amountInWords: "",
    terms: ret.narration || "",
    bankDetails: null,
  };
}
