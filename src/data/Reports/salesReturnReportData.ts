import type { SalesReturnRow } from "../../types/reportsPageType";

export const salesReturnData: SalesReturnRow[] = [
  {
    id: 1,
    salesReturnNo: "SR-2023-001",
    salesReturnDate: "Oct 24, 2023",
    invoiceNo: "INV-10992",
    invoiceDate: "Oct 20, 2023",
    customerName: "Alexander Hamilton",
    payMode: "BANK TRANSFER",
    netValue: 10550.1,
    taxAmount: 1071.01,
    netAmount: 11621.11,

    // ✅ INFO TAB (image 2)
    info: [
      { label: "Stock Location", value: "MANHATTAN FLAGSHIP" },
      { label: "Sales Return No", value: "SR-99812" },
      { label: "Sales Return Date", value: "24-10-2023" },
      { label: "Customer Name", value: "Alexander Hamilton" },

      { label: "Invoice No", value: "INV-44021" },
      { label: "Invoice Date", value: "18-10-2023" },
      { label: "Invoice Time", value: "02:22 PM" },
      { label: "Payment Mode", value: "Credit Note" },

      { label: "Return Agent", value: "Sarah Jenkins" },
      { label: "Currency", value: "USD ($)" },
      { label: "Processing Fee", value: "$15.00" },
      { label: "Total Weight", value: "12.5 kg" },
    ],

    // ✅ DETAILS TAB (image 1)
    details: [
      {
        siNo: "01",
        itemName: "The Architectural Ledger - Vol 1 (Hardcover)",
        quantity: "150 Nos",
        freeQty: "0",
        rateIncl: "45.00",
        rateExcl: "40.91",
        grossAmount: "6,136.50",
        discount: "150.00",
        netValue: "5,986.50",
        tax: "10%",
        taxAmount: "598.65",
        netAmount: "6,585.15",
      },
      {
        siNo: "02",
        itemName: "Modernist Minimalist: Special Edition",
        quantity: "40 Nos",
        freeQty: "2",
        rateIncl: "120.00",
        rateExcl: "109.09",
        grossAmount: "4,363.60",
        discount: "0.00",
        netValue: "4,363.60",
        tax: "10%",
        taxAmount: "436.36",
        netAmount: "4,799.96",
      },
      {
        siNo: "03",
        itemName: "Digital Workspace Typography Guide",
        quantity: "10 Nos",
        freeQty: "0",
        rateIncl: "25.00",
        rateExcl: "21.18",
        grossAmount: "211.80",
        discount: "11.80",
        netValue: "200.00",
        tax: "18%",
        taxAmount: "36.00",
        netAmount: "236.00",
      },
    ],

    detailsSummary: {
      totalQty: "200 Nos",
      totalFreeQty: "2",
      totalTax: "1,071.01",
      totalNet: "11,621.11",
    },
  },

  {
    id: 2,
    salesReturnNo: "SR-2023-002",
    salesReturnDate: "Oct 25, 2023",
    invoiceNo: "INV-11005",
    invoiceDate: "Oct 22, 2023",
    customerName: "Nexus Publishing",
    payMode: "CREDIT",
    netValue: 850,
    taxAmount: 153,
    netAmount: 1003,
  },

  {
    id: 3,
    salesReturnNo: "SR-2023-003",
    salesReturnDate: "Oct 28, 2023",
    invoiceNo: "INV-11012",
    invoiceDate: "Oct 24, 2023",
    customerName: "Vanguard Editorial",
    payMode: "CASH",
    netValue: 420,
    taxAmount: 75.6,
    netAmount: 495.6,
  },
];
