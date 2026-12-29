import type { InventoryUnitDetail } from "../services/inventory/inventoryUnitService";

const LABELS: Record<string, string> = {
  available: "In stock",
  sold: "Sold",
  returned: "Waiting for inspection",
  damaged: "Damaged",
  warranty: "Warranty",
  reserved: "Reserved",
  replaced: "Replaced",
  supplier_returned: "Returned to supplier",
};

export const unitStatusLabel = (status: string) => LABELS[status] ?? status;

/** Count of the listed units per status, in the order the labels above are written. */
export function unitStatusCounts(units: { status: string }[]): [string, number][] {
  const counts = new Map<string, number>();
  units.forEach((unit) => counts.set(unit.status, (counts.get(unit.status) ?? 0) + 1));
  const order = Object.keys(LABELS);
  return [...counts].sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]));
}

export const unitReportColumns = [
  ["product", "Product"], ["brand", "Brand"], ["model", "Model"], ["serial", "Serial"], ["imei1", "IMEI 1"],
  ["imei2", "IMEI 2"], ["status", "Status"], ["location", "Location"], ["purchase_no", "Purchase No"],
  ["supplier", "Supplier"], ["purchase_date", "Purchase Date"], ["invoice_no", "Sale Invoice"],
  ["customer", "Customer"], ["sale_date", "Sale Date"], ["warranty_start", "Warranty From"],
  ["warranty_end", "Warranty Till"], ["supplier_return", "Supplier Return No"],
].map(([key, label]) => ({ key, label }));

const day = (input?: string | null) => (input ? String(input).slice(0, 10) : "");

export const unitReportRows = (units: InventoryUnitDetail[]) => units.map((unit) => ({
  product: unit.product.name,
  brand: unit.product.brand ?? "",
  model: unit.product.model ?? "",
  serial: unit.serial_number ?? "",
  imei1: unit.imei1 ?? "",
  imei2: unit.imei2 ?? "",
  status: unitStatusLabel(unit.status),
  location: unit.location?.name ?? "",
  purchase_no: unit.purchase?.purchase_no ?? "",
  supplier: unit.purchase?.supplier_name ?? "",
  purchase_date: day(unit.purchase?.purchase_date ?? unit.purchase_date),
  invoice_no: unit.sale?.invoice_no ?? "",
  customer: unit.sale?.customer_name ?? "",
  sale_date: day(unit.sale?.invoice_date),
  warranty_start: day(unit.warranty_start),
  warranty_end: day(unit.warranty_end),
  supplier_return: unit.supplier_return?.return_no ?? "",
}));
