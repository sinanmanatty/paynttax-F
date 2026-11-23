import type { Column } from "../Billing/NormalTable";
import { formatMoney } from "../../utils/currency";

// Negative purchase/sales returns shown in standard accounting parentheses,
// e.g. "(80.00)", instead of a raw "-" sign.
const money = (val: unknown) => {
  const n = Number(val) || 0;
  const abs = formatMoney(Math.abs(n));
  return n < 0 ? `(${abs})` : abs;
};

export const taxSummaryReportColumns: Column<any>[] = [
  { key: "taxModelName", label: "TAX MODEL" },
  { key: "taxName", label: "TAX" },
  {
    key: "taxCategory",
    label: "CATEGORY",
    render: (row) =>
      ({
        standard: "Standard",
        zero_rated: "Zero rated",
        exempt: "Exempt",
        out_of_scope: "Out of scope",
      } as Record<string, string>)[row.taxCategory] || "-",
  },
  {
    key: "componentName",
    label: "COMPONENT",
    render: (row) => row.componentName || "-",
  },
  { key: "country", label: "COUNTRY" },
  {
    key: "purchaseAmount",
    label: "PURCHASE AMOUNT",
    render: (row) => money(row.purchaseAmount),
  },
  {
    key: "purchaseTax",
    label: "PURCHASE TAX",
    render: (row) => money(row.purchaseTax),
    renderTotal: (total) => money(total),
  },
  {
    key: "rcmTax",
    label: "REVERSE CHARGE TAX",
    render: (row) => money(row.rcmTax),
    renderTotal: (total) => money(total),
  },
  {
    key: "salesAmount",
    label: "SALES AMOUNT",
    render: (row) => money(row.salesAmount),
  },
  {
    key: "salesTax",
    label: "SALES TAX",
    render: (row) => money(row.salesTax),
    renderTotal: (total) => money(total),
  },
  {
    key: "netTax",
    label: "NET TAX",
    render: (row) => money(row.netTax),
    renderTotal: (total) => money(total),
  },
];
