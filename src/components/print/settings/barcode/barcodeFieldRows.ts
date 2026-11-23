import type { BarcodeContentFieldKey } from "./barcodeDesignerTypes";

// Display metadata for every system field the Barcode Fields tab can show —
// used both for the table's row label and the Create modal's Field dropdown
// (ADDABLE_SYSTEM_FIELD_KEYS in barcodeDesignerTypes.ts controls which of
// these are offered there; `cursymbol` is intentionally absent from that
// list — it's a fixed default row, matching the reference app's dropdown,
// which also never offers a currency-symbol field to add).
//
// `editsPrefix: true` marks fields whose "Field Value" is a static label
// prefix printed ahead of a live date/number (e.g. expiry's "Exp. Dt:"),
// where "Static" toggles whether that prefix shows. All other fields pull
// their value straight from the product/company record and "Static"
// doubles as their visibility toggle (see BarcodeFieldsPanel.tsx).
export const SYSTEM_FIELD_LABELS: Record<BarcodeContentFieldKey, string> = {
  cursymbol: "cursymbol",
  companyName: "Company Name",
  companyLocalName: "Company Local Name",
  name: "Item Name",
  itemLocalName: "Item Local Name",
  itemCode: "Item Code",
  unit: "Unit",
  manufacturer: "Manufacturer",
  category: "Category",
  code: "Barcode",
  price: "Tax Inclusive Rate",
  taxExclusiveRate: "Tax Exclusive Rate",
  minSellingRate: "Minimum Selling Rate",
  maxSellingRate: "Maximum Selling Rate",
  batchNo: "Batch Number",
  packDate: "Mfg / Pack Date",
  expiry: "Expiry Date",
};

export const PREFIX_FIELD_KEYS: ReadonlySet<BarcodeContentFieldKey> = new Set([
  "packDate",
  "expiry",
  "batchNo",
]);

/** Row list built from a settings object's `activeFields` (plus the fixed
 * `cursymbol` row) — the Fields tab table and the Designer tab's "Contents
 * to show" checklist both iterate this so they always list the same fields
 * in the same order. Unlike the pre-redesign version, this is now dynamic:
 * it reflects whichever fields the user has added/removed, not a fixed
 * hardcoded 9. Legacy `packDate`/`expiry` "prefix editing" sub-rows (the old
 * `editsPrefix` extra rows) were folded into each field's own row — Static
 * covers the prefix toggle instead of a separate table row, matching how
 * the reference app shows exactly one row per field. */
export function buildFieldRows(
  activeFields: BarcodeContentFieldKey[],
): { key: BarcodeContentFieldKey; row: string; editsPrefix: boolean }[] {
  return [
    { key: "cursymbol" as BarcodeContentFieldKey, row: SYSTEM_FIELD_LABELS.cursymbol, editsPrefix: false },
    ...activeFields.map((key) => ({
      key,
      row: SYSTEM_FIELD_LABELS[key],
      editsPrefix: PREFIX_FIELD_KEYS.has(key),
    })),
  ];
}
