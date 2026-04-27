import type { AccountGroup } from "../types/creationTable";

export const accountGroupData: AccountGroup[] = [
    {
        id: 1,
        name: "Current Liabilities",
        parent: "Liabilities",
        primary: "Balance Sheet",
    },
    {
        id: 2,
        name: "Direct Income",
        parent: "Revenue",
        primary: "Profit & Loss",
    },
    {
        id: 3,
        name: "Fixed Assets",
        parent: "Assets",
        primary: "Balance Sheet",
    },
];