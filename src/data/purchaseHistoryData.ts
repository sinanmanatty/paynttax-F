export const purchaseHistoryData = [
  {
    id: 1,
    invoice: "INV-2024-001",
    supplier: "Global Logistics Ltd.",
    total: "$12,450.00",
    vat: "$996.00",
    grand: "$13,446.00",
    date: "2024-05-12 14:30",
    status: "PAID",

    // 🔽 PURCHASE INFO
    info: [
      { label: "Invoice No", value: "INV-2024-001" },
      { label: "Supplier", value: "Global Logistics Ltd." },
      { label: "Purchase Date", value: "12 May 2024" },
      { label: "Payment Mode", value: "E-TRANSFER" },
      { label: "Currency", value: "USD ($)" },
      { label: "Freight Charges", value: "$120.00" },
      { label: "Total Weight", value: "45.5 kg" },
    ],

    // 🔽 PURCHASE DETAILS
    details: [
      {
        date: "12 May 2024 | 02:30 PM",
        product: "Steel Rod",
        qty: "100",
        unit: "PCS",
        rate: "$50",
        total: "$5,000",
        vat: "$400",
        net: "$5,400",
      },
      {
        date: "12 May 2024 | 02:30 PM",
        product: "Iron Sheet",
        qty: "50",
        unit: "PCS",
        rate: "$150",
        total: "$7,500",
        vat: "$600",
        net: "$8,100",
      },
    ],
  },

  {
    id: 2,
    invoice: "INV-2024-002",
    supplier: "Apex Industrial Co.",
    total: "$8,200.00",
    vat: "$656.00",
    grand: "$8,856.00",
    date: "2024-05-12 16:15",
    status: "PENDING",

    info: [
      { label: "Invoice No", value: "INV-2024-002" },
      { label: "Supplier", value: "Apex Industrial Co." },
      { label: "Purchase Date", value: "12 May 2024" },
      { label: "Payment Mode", value: "CREDIT" },
      { label: "Currency", value: "USD ($)" },
      { label: "Freight Charges", value: "$80.00" },
      { label: "Total Weight", value: "30 kg" },
    ],

    details: [
      {
        date: "12 May 2024 | 04:15 PM",
        product: "Aluminium Pipes",
        qty: "40",
        unit: "PCS",
        rate: "$100",
        total: "$4,000",
        vat: "$320",
        net: "$4,320",
      },
    ],
  },

  {
    id: 3,
    invoice: "INV-2024-003",
    supplier: "Spectrum Supplies",
    total: "$3,500.00",
    vat: "$280.00",
    grand: "$3,780.00",
    date: "2024-05-13 09:45",
    status: "PAID",

    info: [
      { label: "Invoice No", value: "INV-2024-003" },
      { label: "Supplier", value: "Spectrum Supplies" },
      { label: "Purchase Date", value: "13 May 2024" },
      { label: "Payment Mode", value: "CASH" },
      { label: "Currency", value: "USD ($)" },
      { label: "Freight Charges", value: "$50.00" },
      { label: "Total Weight", value: "15 kg" },
    ],

    details: [
      {
        date: "13 May 2024 | 09:45 AM",
        product: "Plastic Sheets",
        qty: "70",
        unit: "PCS",
        rate: "$50",
        total: "$3,500",
        vat: "$280",
        net: "$3,780",
      },
    ],
  },

  {
    id: 4,
    invoice: "INV-2024-004",
    supplier: "Vertex Solutions",
    total: "$15,700.00",
    vat: "$1,256.00",
    grand: "$16,956.00",
    date: "2024-05-13 11:20",
    status: "DRAFT",

    info: [
      { label: "Invoice No", value: "INV-2024-004" },
      { label: "Supplier", value: "Vertex Solutions" },
      { label: "Purchase Date", value: "13 May 2024" },
      { label: "Payment Mode", value: "DRAFT" },
      { label: "Currency", value: "USD ($)" },
      { label: "Freight Charges", value: "$200.00" },
      { label: "Total Weight", value: "60 kg" },
    ],

    details: [
      {
        date: "13 May 2024 | 11:20 AM",
        product: "Machinery Parts",
        qty: "10",
        unit: "SET",
        rate: "$1,500",
        total: "$15,000",
        vat: "$1,200",
        net: "$16,200",
      },
    ],
  },
];
