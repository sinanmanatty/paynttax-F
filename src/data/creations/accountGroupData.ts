import type { AccountGroup } from "../../types/creationTable";

export const accountGroupData: AccountGroup[] = [
  {
    id: 1,
    name: "Current Liabilities",
    parent: "Liabilities",
    primary: "Balance Sheet",
    account_type: "LIABILITIES",
  },
  {
    id: 2,
    name: "Direct Income",
    parent: "Revenue",
    primary: "Profit & Loss",
    account_type: "INCOME",
  },
  {
    id: 3,
    name: "Fixed Assets",
    parent: "Assets",
    primary: "Balance Sheet",
    account_type: "ASSET",
  },
];
