// components/creation/userColumns.tsx

export const userColumns = [
  {
    key: "username",
    label: "Username",
  },
  {
    key: "full_name",
    label: "Full Name",
  },
  {
    key: "email",
    label: "Email",
  },
  {
    key: "branch_name",
    label: "Branch",
  },
  {
    key: "status",
    label: "STATUS",
    render: (row) => (
      <span
        className={
          row.status === "Active"
            ? "bg-green-100 text-green-600 px-2 py-1 rounded text-xs"
            : "bg-red-100 text-red-600 px-2 py-1 rounded text-xs"
        }
      >
        {row.status}
      </span>
    ),
  },
];
