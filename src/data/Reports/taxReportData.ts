export const taxReportData = [
  {
    id: 1,
    date: "May 08 2026",
    invoiceNo: "INV-5001",
    partyName: "John Traders",
    type: "SALES",
    taxableValue: 1000,
    taxPercent: 18,
    taxAmount: 180, 
    netAmount: 1180,
  },

  {
    id: 2,
    date: "May 02 2026",
    invoiceNo: "PUR-2001",
    partyName: "ABC Suppliers",
    type: "PURCHASE",
    taxableValue: 2000,
    taxPercent: 12,
    taxAmount: 240,
    netAmount: 2240,
  },

  {
    id: 3,
    date: "Apr 10 2026",
    invoiceNo: "RET-1001",
    partyName: "John Traders",
    type: "SALES RETURN",
    taxableValue: 500,
    taxPercent: 18,
    taxAmount: 90,
    netAmount: 590,
  },

  {
    id: 4,
    date: "Apr 15 2026",
    invoiceNo: "PR-3001",
    partyName: "XYZ Distributors",
    type: "PURCHASE RETURN",
    taxableValue: 800,
    taxPercent: 12,
    taxAmount: 96,
    netAmount: 896,
  },
];