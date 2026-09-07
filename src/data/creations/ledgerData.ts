import type { Ledger } from "../../types/creationTable";

export const ledgerData: Ledger[] = [
  {
    id: 1,
    ledger_name: "Salaries Payable",
    ledger_code: "LGR-EXP-001",
    account_group: "CURRENT LIABILITIES",
    opening_type: "Credit",
    opening_balance: 0,
    status: "Active",
  },
  {
    id: 2,
    ledger_name: "Office Supplies",
    ledger_code: "LGR-EXP-042",
    account_group: "ADMINISTRATIVE EXPENSES",
    opening_type: "Debit",
    opening_balance: 1200,
    status: "Active",
  },
];
