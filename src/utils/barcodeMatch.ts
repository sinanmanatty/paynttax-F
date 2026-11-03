/** Mirrors backend services/inventory/barcodeRegistryService.normalize_barcode:
 * trimmed, case-insensitive, empty -> null. Keep both in sync. */
export function normalizeBarcode(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const cleaned = String(value).trim();
  return cleaned ? cleaned.toLowerCase() : null;
}

/** First product whose barcode equals `scanned` under the backend rules. */
export function findProductByBarcode<T extends { barcode?: unknown }>(
  products: readonly T[],
  scanned: unknown,
): T | undefined {
  const target = normalizeBarcode(scanned);
  if (target === null) return undefined;
  return products.find((product) => normalizeBarcode(product.barcode) === target);
}
