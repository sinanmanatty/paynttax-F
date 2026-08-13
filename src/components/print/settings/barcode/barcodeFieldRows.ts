import type { BarcodeContentFieldKey } from "./barcodeDesignerTypes";

// Shared row list for the 9 built-in fields — used by both the Fields tab
// (table view) and the Designer tab's "Contents to show" checklist, so
// they always list the exact same fields in the exact same order.
export const BARCODE_FIELD_ROWS: {
  key: BarcodeContentFieldKey;
  row: string;
  editsPrefix?: boolean;
}[] = [
  { key: "cursymbol", row: "cursymbol" },
  { key: "companyName", row: "Company Name" },
  { key: "name", row: "Item Name" },
  { key: "code", row: "Barcode" },
  { key: "price", row: "Tax Inclusive Rate" },
  { key: "batchNo", row: "Batch Number" },
  { key: "packDate", row: "Mfg / Pack Date" },
  { key: "expiry", row: "Expiry Date" },
  { key: "packDate", row: "Pack", editsPrefix: true },
  { key: "expiry", row: "Expiry", editsPrefix: true },
];
