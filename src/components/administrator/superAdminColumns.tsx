import { formatDateTimeInTenantTz } from "../../utils/timezoneFormat";

export const superAdminColumns = [
  {
    key: "country",
    label: "Country",
    cardRole: "detail" as const,
  },

  {
    key: "state",
    label: "State",
    cardRole: "detail" as const,
    render: (row: any) => <span>{row.state || "-"}</span>,
  },

  {
    key: "district",
    label: "District",
    cardRole: "detail" as const,
    render: (row: any) => <span>{row.district || "-"}</span>,
  },

  {
    key: "full_name",
    label: "Full Name",
    cardRole: "title" as const,
    render: (row: any) => (
      <span>
        {row.full_name}
        {row.is_country_owner && (
          <span className="ms-2 rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
            Country owner
          </span>
        )}
      </span>
    ),
  },

  {
    key: "username",
    label: "Username",
    cardRole: "detail" as const,
  },

  {
    key: "email",
    label: "Email",
    cardRole: "subtitle" as const,
  },
  {
    key: "phone",
    label: "Phone",
    cardRole: "detail" as const,
  },
  {
    key: "admins",
    label: "Admins",
    cardRole: "metric" as const,
  },

  {
    key: "last_login",
    label: "Last Sign-in",
    cardRole: "detail" as const,
    render: (row: any) => (
      <span>{row.last_login ? formatDateTimeInTenantTz(row.last_login) : "Never recorded"}</span>
    ),
  },

  {
    key: "status",

    label: "Status",
    cardRole: "status" as const,

    render: (row: any) => (
      <span
        className={`px-3 py-1 rounded-full text-xs font-semibold ${
          row.status === "Active"
            ? "bg-green-100 text-green-700"
            : "bg-red-100 text-red-700"
        }`}
      >
        {row.status}
      </span>
    ),
  },
];
