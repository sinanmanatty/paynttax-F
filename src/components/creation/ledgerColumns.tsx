import type { Column } from "../../components/Billing/CreationTable";
import type { Ledger } from "../../types/creationTable";

export const ledgerColumns: Column<Ledger>[] = [
    {
        key: "name",
        label: "LEDGER NAME",
        render: (row) => (
            <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded bg-blue-100 flex items-center justify-center">
                    💼
                </div>
                <span className="font-medium">{row.name}</span>
            </div>
        ),
    },

    { key: "code", label: "LEDGER CODE" },

    {
        key: "group",
        label: "ACCOUNT GROUP",
        render: (row) => (
            <span className="bg-gray-200 px-2 py-1 rounded text-xs">
                {row.group}
            </span>
        ),
    },

    { key: "opening", label: "OPENING BALANCE" },

    {
        key: "closing",
        label: "CLOSING BALANCE",
        render: (row) => (
            <span className="font-semibold">{row.closing}</span>
        ),
    },
];