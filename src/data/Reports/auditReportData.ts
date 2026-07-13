// data/Reports/auditReportData.ts

export const auditReportData = [
  {
    id: 1,
    date: "May 10 2026",
    auditId: "AUD-1001",
    userName: "Sajjad",
    action: "CREATE",
    module: "Purchase",
    description: "Created Purchase Invoice",
    status: "SUCCESS",
  },

  {
    id: 2,
    date: "May 11 2026",
    auditId: "AUD-1002",
    userName: "Rahul",
    action: "DELETE",
    module: "Customer",
    description: "Deleted Customer Data",
    status: "FAILED",
  },

  {
    id: 3,
    date: "May 12 2026",
    auditId: "AUD-1003",
    userName: "Niyas",
    action: "UPDATE",
    module: "Stock",
    description: "Updated Stock Quantity",
    status: "SUCCESS",
  },

  {
    id: 4,
    date: "May 13 2026",
    auditId: "AUD-1004",
    userName: "Ameen",
    action: "APPROVE",
    module: "Sales",
    description: "Approved Sales Return",
    status: "SUCCESS",
  },
];
