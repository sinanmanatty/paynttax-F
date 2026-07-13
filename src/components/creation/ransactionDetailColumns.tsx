import type { Column } from "../Billing/NormalTable";

export const transactionDetailColumns: Column<any>[] = [
  { key: "date", label: "DATE & TIME" },
  { key: "product", label: "PRODUCT NAME" },
  { key: "qty", label: "QTY" },
  { key: "unit", label: "UNIT" },
  { key: "rate", label: "RATE" },
  { key: "total", label: "TOTAL" },
  { key: "discount", label: "DISCOUNT" },
  { key: "vat", label: "VAT" },
  { key: "net", label: "NET" },
  { key: "credit", label: "CREDIT" },
];
