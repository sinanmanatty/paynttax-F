// data/dashboard/dashboardTableData.ts

// ======================================================
// DEFAULT DASHBOARD TABLE DATA
// ======================================================

export const transactionTableData = [
  {
    id: "#ORD-7721",
    date: "Oct 24",
    client: "TechCorp",
    type: "Bank",
    amount: "$2450",
    status: "Completed",
  },

  {
    id: "#ORD-7722",
    date: "Oct 25",
    client: "Innova Ltd",
    type: "Cash",
    amount: "$1800",
    status: "Pending",
  },

  {
    id: "#ORD-7723",
    date: "Oct 26",
    client: "Alpha Inc",
    type: "UPI",
    amount: "$3200",
    status: "Completed",
  },

  {
    id: "#ORD-7724",
    date: "Oct 27",
    client: "Beta Solutions",
    type: "Bank",
    amount: "$1500",
    status: "Failed",
  },

  {
    id: "#ORD-7725",
    date: "Oct 28",
    client: "Gamma Traders",
    type: "Cash",
    amount: "$2750",
    status: "Completed",
  },
];

// ======================================================
// SUPER USER DASHBOARD TABLE DATA
// ======================================================

export const adminTableData = [
  {
    id: "ADM-1001",
    admin: "Ameen",
    company: "Paynet Tax UAE",
    country: "UAE",
    users: 42,
    plan: "Premium",
    status: "ACTIVE",
  },

  {
    id: "ADM-1002",
    admin: "Rahul",
    company: "FinEdge Solutions",
    country: "India",
    users: 18,
    plan: "Standard",
    status: "ACTIVE",
  },

  {
    id: "ADM-1003",
    admin: "Niyas",
    company: "Quick Ledger",
    country: "Qatar",
    users: 26,
    plan: "Premium",
    status: "EXPIRED",
  },

  {
    id: "ADM-1004",
    admin: "Shamil",
    company: "Alpha Billing",
    country: "Saudi Arabia",
    users: 11,
    plan: "Basic",
    status: "ACTIVE",
  },

  {
    id: "ADM-1005",
    admin: "Fahad",
    company: "NextGen ERP",
    country: "Oman",
    users: 34,
    plan: "Enterprise",
    status: "BLOCKED",
  },
];


// ======================================================
// ADMINISTRATOR DASHBOARD TABLE DATA
// ======================================================

export const superAdminTableData = [
  {
    id: "SUP-1001",
    superAdmin: "Ameen",
    country: "UAE",
    companies: 12,
    admins: 25,
    plan: "Enterprise",
    status: "ACTIVE",
  },

  {
    id: "SUP-1002",
    superAdmin: "Rahul",
    country: "India",
    companies: 18,
    admins: 40,
    plan: "Premium",
    status: "ACTIVE",
  },

  {
    id: "SUP-1003",
    superAdmin: "Niyas",
    country: "Qatar",
    companies: 8,
    admins: 12,
    plan: "Standard",
    status: "EXPIRED",
  },

  {
    id: "SUP-1004",
    superAdmin: "Shamil",
    country: "Saudi Arabia",
    companies: 15,
    admins: 31,
    plan: "Enterprise",
    status: "ACTIVE",
  },

  {
    id: "SUP-1005",
    superAdmin: "Fahad",
    country: "Oman",
    companies: 6,
    admins: 9,
    plan: "Basic",
    status: "BLOCKED",
  },
];