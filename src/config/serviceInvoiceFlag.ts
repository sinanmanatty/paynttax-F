// Release switch for Service Invoice saving (SI-2, 2026-10-28).
//
// Off by default. Turn it on only after the Service Invoice migration
// (20261028_service_invoice_kind) has been applied to the target database and
// the SI-2 browser checklist has passed:
//   VITE_SERVICE_INVOICE_SAVE_ENABLED=true   (e.g. in .env.local, then restart Vite)
// While off, Save / Save & Print stay disabled and nothing is sent to the
// server, so a backend without the migration is never hit by this page.
export const isServiceInvoiceSaveEnabled = (): boolean =>
  String(import.meta.env.VITE_SERVICE_INVOICE_SAVE_ENABLED ?? "").trim().toLowerCase() === "true";
