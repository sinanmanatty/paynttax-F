import type { SalesReportRow } from "../../types/reportsPageType";

export const salesReportData: SalesReportRow[] = [
  {
    id: 6,
    salesNo: "6",
    salesDate: "May 08 2026",
    invoiceNo: "INV-99301-B",
    invoiceDate: "May 08 2026",
    customerName: "aaju",
    payMode: "SBI",
    netValue: 15300,
    taxAmount: 0,
    netAmount: 15300,

    // ✅ SALE INFO (MATCH IMAGE 2)
    info: [
      { label: "Stock Location", value: "MUMBAI MAIN STOCK LOCATION - BAY 04" },
      { label: "Invoice No", value: "INV-99301-B" },
      { label: "Invoice Date", value: "13-04-2026" },
      { label: "Customer Name", value: "aaju" },

      { label: "Invoice Name", value: "TAX INVOICE" },
      { label: "Invoice Time", value: "03:26 PM" },
      { label: "Area", value: "Nariman Point" },
      { label: "Payment Mode", value: "Bank Transfer" },

      { label: "Sales Order Date", value: "12 Oct 2023" },
      { label: "Currency", value: "INR (₹)" },
      { label: "Credit Period", value: "30 Days" },
      { label: "Due Date", value: "13-11-2023" },
    ],

    // ✅ SALE DETAILS (MATCH IMAGE 1)
    details: [
      {
        siNo: "01",
        itemName: "Advanced Macroeconomics (Vol 4)",
        quantity: "250 Nos",
        freeQty: "10",
        rateIncl: "350.00",
        rateExcl: "312.50",
        grossAmount: "78,125.00",
        discount: "5,000.00",
        netValue: "73,125.00",
        tax: "12%",
        taxAmount: "8,775.00",
        netAmount: "81,900.00",
      },
      {
        siNo: "02",
        itemName: "Modern Sociological Theory",
        quantity: "25 Nos",
        freeQty: "0",
        rateIncl: "220.00",
        rateExcl: "196.42",
        grossAmount: "4,910.50",
        discount: "250.00",
        netValue: "4,660.50",
        tax: "18%",
        taxAmount: "889.00",
        netAmount: "5,550.00",
      },
    ],

    // ✅ DETAILS SUMMARY
    detailsSummary: {
      totalQty: "275 Nos",
      totalFreeQty: "10",
      totalTax: "9,664.00",
      totalNet: "87,450.00",
    },
  },

  {
    id: 7,
    salesNo: "7",
    salesDate: "May 02 2026",
    invoiceNo: "INV-99302",
    invoiceDate: "May 02 2026",
    customerName: "Premium Client Inc.",
    payMode: "CASH",
    netValue: 24500,
    taxAmount: 1225,
    netAmount: 25725,

    // (optional minimal info)
    info: [
      { label: "Customer Name", value: "Premium Client Inc." },
      { label: "Area", value: "Downtown" },
      { label: "Payment Mode", value: "CASH" },
    ],

    details: [],
  },
];
