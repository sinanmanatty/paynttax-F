import { formatCurrencyTotals } from "../../utils/currencyTotals";

export const reportColumns = [
  {
    key: "company",
    label: "Company",
    cardRole: "title" as const,
  },

  {
    key: "admin",
    label: "Admin",
    cardRole: "subtitle" as const,
  },

  {
    key: "users",
    label: "Users",
    cardRole: "metric" as const,
  },

  {
    key: "branches",
    label: "Branches",
    cardRole: "metric" as const,
  },

  {
    key: "revenue",
    label: "Revenue",
    cardRole: "metric" as const,
    // API sums land here as raw floats (e.g. 4678.9039999999995 --
    // classic binary floating-point drift from summing decimals
    // server-side). Format to 2dp with thousands grouping instead of
    // rendering the raw float, and right-align like any other numeric
    // column so the values line up down the column.
    // Posted and paid invoices only, with the currency code; a company that
    // billed in several currencies shows each one (never one added-up sum).
    render: (row: any) => formatCurrencyTotals(row.revenue_by_currency),
    align: "right" as const,
  },

  {
    key: "expiry",
    label: "Expiry",
    cardRole: "detail" as const,
  },

  {
    key: "status",
    label: "Status",
    cardRole: "status" as const,
  },
];
