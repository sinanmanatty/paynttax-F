// Which document-specific rows a regular A4 template shows, decided from the
// print type. Only labels / applicability live here; values always come from
// the saved record, and a row with no value is never rendered.
/** What the thermal footer carries for a document type.
 *  configured: the tenant's thank-you / footer text (customer-facing sales).
 *  terms: the document's own saved terms/narration, never the retail text.
 *  none: no footer (supplier-side documents). */
export type FooterMode = "configured" | "terms" | "none";

export type DocumentFields = {
  footerMode: FooterMode;
  /** Heading of the document-details box ("Invoice Details" for invoices). */
  detailsTitle: string;
  /** Label for the date in `dueDate`, or null when no such date applies. */
  dueDateLabel: string | null;
};

const DETAILS: Record<string, DocumentFields> = {
  invoice: { footerMode: "configured", detailsTitle: "Invoice Details", dueDateLabel: "Due Date" },
  service_invoice: { footerMode: "configured", detailsTitle: "Invoice Details", dueDateLabel: "Due Date" },
  purchase: { footerMode: "none", detailsTitle: "Purchase Details", dueDateLabel: "Due Date" },
  proforma_invoice: { footerMode: "terms", detailsTitle: "Proforma Details", dueDateLabel: "Due Date" },
  quotation: { footerMode: "terms", detailsTitle: "Quotation Details", dueDateLabel: null },
  sales_order: { footerMode: "terms", detailsTitle: "Order Details", dueDateLabel: null },
  purchase_order: { footerMode: "terms", detailsTitle: "Order Details", dueDateLabel: "Expected Delivery" },
  delivery_note: { footerMode: "terms", detailsTitle: "Delivery Details", dueDateLabel: null },
  sales_return: { footerMode: "configured", detailsTitle: "Return Details", dueDateLabel: null },
  purchase_return: { footerMode: "none", detailsTitle: "Return Details", dueDateLabel: null },
};

export function documentFieldsForPrintType(
  printType: string | null | undefined,
): DocumentFields | undefined {
  return printType ? DETAILS[printType] : undefined;
}

/** `dueDate` defaults to the document date when a document has no real due /
 *  delivery date (createBasePrintSnapshot does this), so a due-date row is only
 *  meaningful when it differs from the document date. */
export function showDueDate(data: {
  dueDate?: string;
  invoiceDate?: string;
}): boolean {
  const due = String(data.dueDate ?? "").trim();
  return !!due && due !== String(data.invoiceDate ?? "").trim();
}

/** Adds detailsTitle / dueDateLabel when the caller did not set them.
 *  Unknown print types are returned untouched. */
export function withDocumentFields<T>(
  printType: string | null | undefined,
  printData: T,
): T {
  const fields = documentFieldsForPrintType(printType);
  if (!fields || typeof printData !== "object" || printData === null) {
    return printData;
  }
  const data = printData as {
    detailsTitle?: string;
    dueDateLabel?: string | null;
    footerMode?: FooterMode;
  };
  return {
    ...(printData as object),
    footerMode: data.footerMode ?? fields.footerMode,
    detailsTitle: data.detailsTitle ?? fields.detailsTitle,
    dueDateLabel:
      data.dueDateLabel !== undefined ? data.dueDateLabel : fields.dueDateLabel,
  } as T;
}

/** The due-date row a template should render, or null for none. When no
 *  dueDateLabel was supplied (template used outside PrintRenderer, e.g. the
 *  gallery preview) the legacy always-show "Due Date" row is kept. */
export function dueDateRow(props: {
  dueDate?: string;
  invoiceDate?: string;
  dueDateLabel?: string | null;
}): { label: string; value: string } | null {
  if (props.dueDateLabel === undefined) {
    return { label: "Due Date", value: props.dueDate ?? "" };
  }
  if (props.dueDateLabel === null || !showDueDate(props)) return null;
  return { label: props.dueDateLabel, value: String(props.dueDate) };
}

/** Thermal footer text for a snapshot. Without a footerMode (unclassified
 *  prints, previews) the tenant's configured footer is kept as before. */
export function thermalFooterText(
  data: { footerMode?: FooterMode; terms?: string } | null | undefined,
  configured: string,
): string {
  const mode = data?.footerMode ?? "configured";
  if (mode === "none") return "";
  if (mode === "terms") return String(data?.terms ?? "").trim();
  return configured;
}
