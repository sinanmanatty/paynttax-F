/**
 * Status text for saved Quotations, Sales Orders, Delivery Notes and Proforma
 * Invoices. The server adds `billing_status` ("open" | "partly_billed" |
 * "billed" | "converted") and `billing_ref` (the bill or document it moved to)
 * to each listed document; drafts, cancelled and rejected documents carry none
 * and keep their saved status.
 */
export type BillingStatus = "open" | "partly_billed" | "billed" | "converted";

type StatusRow = { status?: string | null; billing_status?: string | null; billing_ref?: string | null };

function capitalise(text: string): string {
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : text;
}

export function documentStatusLabel(row: StatusRow): string {
  const ref = row.billing_ref ? String(row.billing_ref) : "";
  switch (row.billing_status) {
    case "billed":
      return ref ? `Billed on ${ref}` : "Billed";
    case "partly_billed":
      return "Partly billed";
    case "converted":
      return ref ? `Converted to ${ref}` : "Converted";
    case "open":
      return "Open";
    default:
      return capitalise((row.status || "").replace(/_/g, " ")) || "-";
  }
}

export function documentStatusTone(row: StatusRow): string {
  switch (row.billing_status) {
    case "billed":
      return "text-emerald-700";
    case "partly_billed":
    case "converted":
      return "text-amber-700";
    case "open":
      return "text-[#0b74c4]";
    default:
      return (row.status || "") === "cancelled" || (row.status || "") === "rejected" ? "text-red-600" : "text-gray-600";
  }
}
