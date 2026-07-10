export const customerLedgerReportData = [
  {
    sl: "01",
    date: "Oct  24 2023",
    transactionType: "CASH SALE",
    details: "Invoice #8842 - Enterprise Subscription Renewal",
    payments: 1250,
    userId: "USR-772",

    info: [
      { label: "Invoice No", value: "INV-8842" },
      { label: "Customer", value: "Acme Corp" },
      { label: "Payment Method", value: "Cash" },
      { label: "Created By", value: "Admin" },
      { label: "Branch", value: "Dubai Main" },
    ],
  },

  {
    sl: "02",
    date: "Oct 23 2023",
    transactionType: "CASH EXPENSE",
    details: "Office Utility - Server Maintenance",
    payments: 425,
    userId: "USR-219",

    info: [
      { label: "Expense Type", value: "Utility" },
      { label: "Department", value: "IT" },
      { label: "Approved By", value: "Manager" },
      { label: "Payment Method", value: "Bank" },
    ],
  },

  {
    sl: "03",
    date: "Oct 22 2023",
    transactionType: "CASH RECEIPT",
    details: "Settlement from Merchant ID #9901",
    payments: 650,
    userId: "USR-772",

    info: [
      { label: "Receipt No", value: "RCPT-9901" },
      { label: "Collected By", value: "Cashier 1" },
      { label: "Payment Type", value: "Cash" },
    ],
  },
];

export const supplierLedgerReportData = [
  {
    sl: "01",
    date: "Oct 24 2023",
    transactionType: "PAYMENT",
    details: "Supplier Bill #1122",
    payments: 4500,
    userId: "USR-8821",
  },

  {
    sl: "02",
    date: "Oct 25 2023",
    transactionType: "WIRE TRANSFER",
    details: "Supplier Settlement",
    payments: 3200,
    userId: "SYSTEM",
  },
];
