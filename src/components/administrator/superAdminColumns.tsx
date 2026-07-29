export const superAdminColumns = [
  {
    key: "country",
    label: "Country",
  },

  {
    key: "full_name",
    label: "Full Name",
  },

  {
    key: "username",
    label: "Username",
  },

  {
    key: "email",
    label: "Email",
  },
  {
    key: "phone",
    label: "Phone",
  },
  {
    key: "admins",
    label: "Admins",
  },

  {
    key: "status",

    label: "Status",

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
