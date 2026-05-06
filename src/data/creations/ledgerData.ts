import type { Ledger } from "../types/creationTable";

export const ledgerData: Ledger[] = [
    {
        id: 1,
        name: "Salaries Payable",
        code: "LGR-EXP-001",
        group: "CURRENT LIABILITIES",
        opening: "0.00 Cr",
        closing: "12,450.00 Cr",
    },
    {
        id: 2,
        name: "Office Supplies",
        code: "LGR-EXP-042",
        group: "ADMINISTRATIVE EXPENSES",
        opening: "1,200.00 Dr",
        closing: "4,580.00 Dr",
    },
];