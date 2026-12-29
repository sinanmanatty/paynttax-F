// Commercial details on Quotations, Sales Orders and Delivery Notes (server migration
// 20261228_document_details). The form keeps them as text; the server stores "" as empty.

export const QUOTATION_DETAIL_KEYS = ["valid_until", "reference_no", "terms"] as const;
export const SALES_ORDER_DETAIL_KEYS = ["expected_delivery_date", "customer_reference"] as const;
export const DELIVERY_NOTE_DETAIL_KEYS = [
  "vehicle_no",
  "transporter",
  "lr_no",
  "eway_bill_no",
  "delivery_address",
] as const;

export type DetailKey =
  | (typeof QUOTATION_DETAIL_KEYS)[number]
  | (typeof SALES_ORDER_DETAIL_KEYS)[number]
  | (typeof DELIVERY_NOTE_DETAIL_KEYS)[number];

/** Form values for a saved document: missing details become empty boxes. */
export function detailFormValues(
  saved: Record<string, unknown> | null | undefined,
  keys: readonly DetailKey[],
): Record<string, string> {
  const values: Record<string, string> = {};
  for (const key of keys) {
    const value = saved?.[key];
    values[key] = value === null || value === undefined ? "" : String(value);
  }
  return values;
}

/** Payload values: every key is sent, so clearing a box on an edit clears it on the server. */
export function detailPayload(
  form: Record<string, unknown>,
  keys: readonly DetailKey[],
): Record<string, string> {
  const values: Record<string, string> = {};
  for (const key of keys) {
    const value = form[key];
    values[key] = typeof value === "string" ? value.trim() : value == null ? "" : String(value);
  }
  return values;
}
