export const superAdminReportColumns = [
  {
    key: "country",
    label: "Country",
    cardRole: "title" as const,
  },

  {
    key: "superUser",
    label: "Super User",
    cardRole: "subtitle" as const,
  },

  {
    key: "companies",
    label: "Companies",
    cardRole: "metric" as const,
  },

  {
    key: "admins",
    label: "Admins",
    cardRole: "metric" as const,
  },

  {
    key: "users",
    label: "Users",
    cardRole: "metric" as const,
  },

  {
    key: "revenue",
    label: "Revenue",
    cardRole: "detail" as const,
  },

  {
    key: "status",
    label: "Status",
    cardRole: "status" as const,
  },
];
