export const ledgerReportData = [
  // 🔹 Opening Balance
  {
    id: "opening",
    date: "",
    voucherNo: "",
    voucherType: "",
    ledgerName: "Opening Balance",
    debit: "",
    credit: "",
    balance: "4,010.00",
    balanceType: "Cr",
    isSummary: true,
  },

  // 🔹 Transactions (example)
  {
    id: 1,
    date: "May 02 2026",
    voucherNo: "VCH-1001",
    voucherType: "SALES",
    ledgerName: "Sales Account",
    debit: "",
    credit: 2000,
    balance: "6,010.00",
    balanceType: "Cr",
  },

  {
    id: 2,
    date: "April 02 2026",
    voucherNo: "VCH-1002",
    voucherType: "PURCHASE",
    ledgerName: "Purchase Account",
    debit: 1000,
    credit: "",
    balance: "5,010.00",
    balanceType: "Cr",
  },

  // 🔹 Total Row
  {
    id: "total",
    date: "",
    voucherNo: "",
    voucherType: "",
    ledgerName: "Total",
    debit: 1000,
    credit: 2000,
    balance: "",
    balanceType: "",
    isSummary: true,
  },

  // 🔹 Closing Balance
  {
    id: "closing",
    date: "",
    voucherNo: "",
    voucherType: "",
    ledgerName: "Closing Balance",
    debit: "",
    credit: "",
    balance: "5,010.00",
    balanceType: "Cr",
    isSummary: true,
  },
];
