import type { Column } from "../Billing/NormalTable";

// Compact main table only — everything else (old/new values, IP, user agent,
// failure reason, etc.) lives in the "More Details" expandable row instead.
// See AuditReportExpandedDetails.tsx.
const auditReportColumns: Column<any>[] = [
  { key: "date", label: "DATE" },
  { key: "time", label: "TIME" },
  { key: "username", label: "USER" },
  { key: "role", label: "ROLE" },
  { key: "action", label: "ACTION" },
  { key: "module", label: "MODULE" },
  { key: "entityNo", label: "ENTITY NO" },
  { key: "description", label: "DESCRIPTION" },
  { key: "status", label: "STATUS" },
];

export default auditReportColumns;
