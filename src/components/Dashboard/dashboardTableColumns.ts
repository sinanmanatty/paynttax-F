// components/Dashboard/dashboardTableColumns.ts

// ======================================================
// DEFAULT DASHBOARD TABLE COLUMNS
// ======================================================

export const transactionTableColumns = [
  {
    key: "id",
    label: "Transaction ID",
  },

  {
    key: "date",
    label: "Date",
  },

  {
    key: "client",
    label: "Client",
  },

  {
    key: "type",
    label: "Type",
  },

  {
    key: "amount",
    label: "Amount",
  },

  {
    key: "status",
    label: "Status",
  },
];

// ======================================================
// SUPER USER TABLE COLUMNS
// ======================================================

export const adminTableColumns = [
  {
    key: "id",
    label: "Admin ID",
  },

  {
    key: "admin",
    label: "Admin",
  },

  {
    key: "company",
    label: "Company",
  },

  {
    key: "country",
    label: "Country",
  },

  {
    key: "users",
    label: "Users",
  },

  {
    key: "plan",
    label: "Plan",
  },

  {
    key: "status",
    label: "Status",
  },
];

// ======================================================
// ADMINISTRATOR DASHBOARD TABLE COLUMNS
// ======================================================

export const superAdminColumns = [
  {
    key: "id",
    label: "ID",
  },

  {
    key: "superAdmin",
    label: "Super Admin",
  },

  {
    key: "country",
    label: "Country",
  },

  {
    key: "companies",
    label: "Companies",
  },

  {
    key: "admins",
    label: "Admins",
  },

  {
    key: "plan",
    label: "Plan",
  },

  {
    key: "status",
    label: "Status",
  },
];
