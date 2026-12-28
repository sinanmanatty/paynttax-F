// VAT receipts of Gulf companies: bilingual title, the seller's tax number and, in Saudi Arabia, the ZATCA code.
//
// ZATCA e-invoicing phase 1 (generation): the QR of a simplified tax invoice is the Base64 of five TLV fields (tag byte,
// length byte, UTF-8 value): seller name, VAT number, time stamp, total with VAT, VAT total. Phase 2 (integration) adds
// signed XML and tags 6-9, which come from the server, not from here. See docs/ZATCA_PHASE2_ROADMAP.md.
//
// Only a posted sales invoice of a company with a valid tax number becomes a "tax invoice"; a company that is not
// registered for VAT must not print that title.
import type { InvoiceTemplateProps } from "../components/print/templates/invoice/invoiceTemplateTypes";
import { resolveCountryLabel } from "./countryAliases";
import { validateTaxId } from "./taxIdValidation";

type Country = "saudi arabia" | "united arab emirates" | "oman" | "bahrain";

const ID_LABEL: Record<Country, string> = {
  "saudi arabia": "VAT Reg. No. / الرقم الضريبي",
  "united arab emirates": "TRN / رقم التسجيل الضريبي",
  oman: "VATIN / رقم التعريف الضريبي",
  bahrain: "VAT Account No. / رقم حساب ضريبة القيمة المضافة",
};
const GCC = new Set<string>([...Object.keys(ID_LABEL), "qatar", "kuwait"]);

export type GccTaxInvoice = {
  title: string;
  idLabel: string;
  taxLabel: string;
  totalLabel: string;
  /** Base64 TLV for the QR; "" outside Saudi Arabia. */
  qr: string;
};

const canonical = (country?: string | null) => resolveCountryLabel(country ?? "").trim().toLowerCase();

/** Second-language dish names print on receipts of these companies. */
export const isGccCountry = (country?: string | null): boolean => GCC.has(canonical(country));

type SavedInvoice = { tax_country?: string | null; posted_at?: string | null; created_at?: string | null; status?: string | null };

export const taxDocumentOf = (saved: SavedInvoice, companyCountry: string | null) => ({
  country: saved.tax_country || companyCountry,
  // The moment the bill was issued, not its business day.
  issuedAt: saved.posted_at || saved.created_at || null,
  status: saved.status ?? null,
});

function base64(bytes: number[]): string {
  return btoa(String.fromCharCode(...bytes));
}

/** Base64 TLV of ZATCA phase 1; "" when a value is missing or too long, never a code that reads wrong. */
export function zatcaTlv(fields: { seller: string; vatNumber: string; timestamp: string; total: string; vat: string }): string {
  const out: number[] = [];
  const values = [fields.seller, fields.vatNumber, fields.timestamp, fields.total, fields.vat];
  for (let i = 0; i < values.length; i += 1) {
    const bytes = new TextEncoder().encode(values[i].trim());
    if (bytes.length === 0 || bytes.length > 255) return "";
    out.push(i + 1, bytes.length, ...bytes);
  }
  return base64(out);
}

/** 2026-12-28T10:15:00Z. Server times without a zone are UTC. */
function utcStamp(value?: string | null): string {
  if (!value) return "";
  const date = new Date(/(Z|[+-]\d{2}:?\d{2})$/.test(value) ? value : `${value}Z`);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().replace(/\.\d{3}Z$/, "Z");
}

export function gccTaxInvoice(data: Partial<InvoiceTemplateProps>): GccTaxInvoice | null {
  const doc = data.taxDocument;
  if (!doc || data.partyLabel === "Supplier") return null;
  if (["", "draft", "cancelled"].includes(String(doc.status ?? "").trim().toLowerCase())) return null;
  const country = canonical(doc.country) as Country;
  if (!(country in ID_LABEL)) return null;
  const vat = validateTaxId(country, data.trn);
  if (!vat.ok || !vat.normalized) return null;
  // A buyer with a tax number gets a full tax invoice; everybody else the simplified one.
  const simplified = !String(data.customerTaxId ?? "").trim();
  return {
    title: simplified ? "Simplified Tax Invoice / فاتورة ضريبية مبسطة" : "Tax Invoice / فاتورة ضريبية",
    idLabel: ID_LABEL[country],
    taxLabel: "VAT / ضريبة القيمة المضافة",
    totalLabel: "Total incl. VAT / الإجمالي شامل الضريبة",
    qr: country !== "saudi arabia" ? "" : zatcaTlv({
      seller: data.companyName ?? "",
      vatNumber: vat.normalized,
      timestamp: utcStamp(doc.issuedAt),
      total: Number(data.total ?? 0).toFixed(2),
      vat: Number(data.taxAmount ?? 0).toFixed(2),
    }),
  };
}
