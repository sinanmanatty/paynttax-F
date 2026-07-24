import type { Column } from "../Billing/NormalTable";

export default function userActivityColumns(): Column<any>[] {
  return [
    { key: "date", label: "DATE" },
    { key: "time", label: "TIME" },
    { key: "username", label: "USER" },
    { key: "role", label: "ROLE" },
    { key: "action", label: "ACTION" },
    { key: "module", label: "MODULE" },
    { key: "description", label: "DESCRIPTION" },
    { key: "ipAddress", label: "IP ADDRESS" },
  ];
}
