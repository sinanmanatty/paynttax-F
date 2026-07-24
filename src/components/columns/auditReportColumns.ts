import type { Column } from "../Billing/NormalTable";

const auditReportColumns: Column<any>[] = [
  { key: "date", label: "DATE" },
  { key: "time", label: "TIME" },
  { key: "username", label: "USER" },
  { key: "role", label: "ROLE" },
  { key: "action", label: "ACTION" },
  { key: "module", label: "MODULE" },
  { key: "entityNo", label: "ENTITY NO" },
  { key: "description", label: "DESCRIPTION" },
  { key: "ipAddress", label: "IP ADDRESS" },
];

export default auditReportColumns;
