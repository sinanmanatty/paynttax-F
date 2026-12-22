// Who may cancel a posted sales invoice (the server checks the same in cancel_invoice_handler):
// the company admin in any branch; a staff user only with the "Cancel Invoice" permission, in their own branch.
export function canCancelInvoices(role: string | null | undefined, permissions: string[] | null | undefined): boolean {
  return String(role || "").toLowerCase() === "admin" || (permissions ?? []).includes("INVOICE_CANCEL");
}
