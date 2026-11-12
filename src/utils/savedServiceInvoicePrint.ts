import type { ServiceInvoiceOut } from "../services/billing/serviceInvoiceService";
import { createBasePrintSnapshot } from "./printCompanyProfile";
import { printBranchOf } from "./printBranch";
import { withPartyIdentity } from "./printPartyIdentity";
import { getPrintablePaymentMode, resolvePrintBankDetails } from "./printBankDetails";
import { printableDate } from "./savedInvoicePrint";
import { getEmployees } from "../services/creations/employeeService";
import { printTaxNumberLabel } from "./taxLabels";

type PrintableBanks = Parameters<typeof resolvePrintBankDetails>[0];

/**
 * Print snapshot for a SAVED Service Invoice (Save & Print, header Print,
 * Service Report print). Every value is the server's persisted one -- stored
 * line tax/total, stored header totals, stored currency and tax snapshot.
 * Nothing is recalculated here.
 */
/** Invoice date + saved Credit Period (days); the invoice date when none. */
function dueDateOf(invoiceDate?: string | null, creditPeriod?: number | null): string {
  const start = printableDate(invoiceDate);
  const days = Number(creditPeriod);
  if (!start || !Number.isFinite(days) || days <= 0) return start;
  const due = new Date(`${start}T00:00:00`);
  if (Number.isNaN(due.getTime())) return start;
  due.setDate(due.getDate() + Math.trunc(days));
  return printableDate(`${due.getFullYear()}-${String(due.getMonth() + 1).padStart(2, "0")}-${String(due.getDate()).padStart(2, "0")}T00:00:00`);
}

/** Persisted line tax components summed per component (e.g. CGST 9%,
 *  SGST 9%). Returned only when they add up to the stored tax total, so a
 *  printed split can never disagree with the printed tax amount. */
export function serviceTaxBreakdown(full: ServiceInvoiceOut): Array<{ label: string; amount: number }> {
  const totals = new Map<string, number>();
  for (const item of full.items || []) {
    for (const c of item.components || []) {
      const label = `${c.component_name} ${Number(c.component_rate)}%`;
      totals.set(label, (totals.get(label) || 0) + Number(c.component_amount || 0));
    }
  }
  const rows = [...totals].map(([label, amount]) => ({ label, amount: Math.round(amount * 100) / 100 }));
  const sum = rows.reduce((acc, row) => acc + row.amount, 0);
  return rows.length && Math.abs(sum - Number(full.tax_amount || 0)) <= 0.01 ? rows : [];
}

/** Name of the employee saved on the invoice (More Info > Employee), looked up
 *  from the tenant-scoped employee list. "" when none/unknown -- never guessed. */
async function savedEmployeeName(employeeId: unknown): Promise<string> {
  const id = Number(employeeId);
  if (!(id > 0)) return "";
  try {
    const response = await getEmployees();
    const rows = response?.data?.data ?? response?.data ?? [];
    const match = (Array.isArray(rows) ? rows : []).find((e: { id?: number }) => Number(e.id) === id);
    return String(match?.name ?? match?.employee_name ?? "");
  } catch {
    return "";
  }
}

export async function buildSavedServiceInvoicePrintSnapshotWithoutParty(
  full: ServiceInvoiceOut,
  banks: PrintableBanks,
) {
  const paymentMode = getPrintablePaymentMode(
    full as unknown as Parameters<typeof getPrintablePaymentMode>[0],
    "CREDIT",
  );
  const base = await createBasePrintSnapshot({
    documentTitle: "Service Invoice",
    invoiceNo: full.invoice_no || "",
    invoiceDate: printableDate(full.invoice_date),
    dueDate: dueDateOf(full.invoice_date, full.credit_period),
    branchId: printBranchOf(full, null),
  });

  return {
    ...base,
    country: full.tax_profile_key || full.tax_country || base.country,
    currency: full.currency || base.currencySymbol,
    currencySymbol: full.currency || base.currencySymbol,
    customerName: full.customer_name || "",
    customerPhone: full.phone || "",
    customerTaxId: full.trn_no || "",
    customerAddress: "",
    paymentMode,
    payments:
      full.payments && full.payments.length
        ? full.payments
        : full.payment_method
          ? [{ mode: full.payment_method, amount: full.grand_total }]
          : undefined,
    bankDetails: resolvePrintBankDetails(banks, paymentMode, full.bank_id),
    salesman: await savedEmployeeName(full.employee_id),
    documentStatus: full.status,
    narration: full.narration || "",
    items: (full.items || []).map((item) => ({
      name: item.product_name || "Service",
      // Scope of Service is the line's printed description.
      description: item.scope_of_service || "",
      qty: Number(item.qty || 0),
      price: Number(item.rate || 0),
      tax: Number(item.tax_pct || 0),
      total: Number(item.total ?? item.amount ?? 0),
      components: item.components || [],
      taxableAmount: Number(item.taxable_base ?? 0),
      taxAmount: Number(item.tax_amt ?? 0),
      discountAmount: Number(item.discount_amt || 0),
      discountPercent: Number(item.discount_pct || 0),
    })),
    subtotal: full.sub_total,
    taxAmount: full.tax_amount,
    discount: full.discount_amount,
    total: full.grand_total,
    amountInWords: "",
    terms: "",
  };
}

export async function buildSavedServiceInvoicePrintSnapshot(
  full: ServiceInvoiceOut,
  banks: PrintableBanks,
) {
  const snapshot = await withPartyIdentity(
    await buildSavedServiceInvoicePrintSnapshotWithoutParty(full, banks),
    "customer",
    full.customer_id,
  );
  return withServiceThermalDetails(snapshot, full);
}

/** Built-in thermal extras for a saved Service Invoice (the A4 templates
 *  ignore these fields): every row printed, the customer's tax number,
 *  salesman, credit period, due date and the persisted GST split. */
export function withServiceThermalDetails<
  T extends { customerTaxId?: string; salesman?: string; dueDate?: string; country?: string | null },
>(snapshot: T, full: ServiceInvoiceOut) {
  const creditDays = Number(full.credit_period) || 0;
  return {
    ...snapshot,
    thermalShowAll: true,
    dotMatrixTextLayout: true,
    extraDetailRows: [
      { label: printTaxNumberLabel(snapshot.country), value: snapshot.customerTaxId || "" },
      { label: "Salesman", value: snapshot.salesman || "" },
      { label: "Credit Period", value: creditDays > 0 ? `${creditDays} days` : "" },
      { label: "Due Date", value: creditDays > 0 ? snapshot.dueDate || "" : "" },
    ],
    taxBreakdown: serviceTaxBreakdown(full),
  };
}
