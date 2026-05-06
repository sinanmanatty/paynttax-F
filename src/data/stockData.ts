export const stockData = [
  {
    id: 1,
    itemName: "MacBook Pro M3 14\"",
    itemCode: "MBP-14-M3-001",
    barCode: "23DS33HT66J",
    category: "Electronics",

    sellingPrice: 150000,
    vat: 18,
    cost: 130000,
    stock: 33,

    stockValue: 33 * 130000, // ✅ 4,290,000

    status: "IN STOCK",

    info: [
      { label: "Product Name", value: "MacBook Pro M3 14\"" },
      { label: "Product Code", value: "MBP-14-M3-001" },
      { label: "Category", value: "Electronics" },
      { label: "Stock", value: "33 Nos" },
      { label: "Selling Price", value: "150000" },
      { label: "Cost", value: "130000" },
      { label: "VAT", value: "18%" },
      { label: "Stock Value", value: "4290000" },
      { label: "Status", value: "IN STOCK" },
    ],
  },

  {
    id: 2,
    itemName: "LaserJet Enterprise X2",
    itemCode: "PRNT-LX2-99",
    barCode: "PRNT998877",
    category: "Office",

    sellingPrice: 25000,
    vat: 12,
    cost: 20000,
    stock: 4,

    stockValue: 4 * 20000, // ✅ 80,000

    status: "LOW STOCK",

    info: [
      { label: "Product Name", value: "LaserJet Enterprise X2" },
      { label: "Product Code", value: "PRNT-LX2-99" },
      { label: "Category", value: "Office" },
      { label: "Stock", value: "4 Nos" },
      { label: "Selling Price", value: "25000" },
      { label: "Cost", value: "20000" },
      { label: "VAT", value: "12%" },
      { label: "Stock Value", value: "80000" },
      { label: "Status", value: "LOW STOCK" },
    ],
  },

  {
    id: 3,
    itemName: "Industrial Controller v4",
    itemCode: "IND-V4-CONT",
    barCode: "IND445566",
    category: "Industrial",

    sellingPrice: 50000,
    vat: 18,
    cost: 42000,
    stock: 0,

    stockValue: 0 * 42000, // ✅ 0

    status: "OUT OF STOCK",

    info: [
      { label: "Product Name", value: "Industrial Controller v4" },
      { label: "Product Code", value: "IND-V4-CONT" },
      { label: "Category", value: "Industrial" },
      { label: "Stock", value: "0 Nos" },
      { label: "Selling Price", value: "50000" },
      { label: "Cost", value: "42000" },
      { label: "VAT", value: "18%" },
      { label: "Stock Value", value: "0" },
      { label: "Status", value: "OUT OF STOCK" },
    ],
  },

  {
    id: 4,
    itemName: "Core Router G10",
    itemCode: "NET-G10-ROUT",
    barCode: "NET112233",
    category: "Electronics",

    sellingPrice: 18000,
    vat: 18,
    cost: 15000,
    stock: 170,

    stockValue: 170 * 15000, // ✅ 2,550,000

    status: "IN STOCK",

    info: [
      { label: "Product Name", value: "Core Router G10" },
      { label: "Product Code", value: "NET-G10-ROUT" },
      { label: "Category", value: "Electronics" },
      { label: "Stock", value: "170 Nos" },
      { label: "Selling Price", value: "18000" },
      { label: "Cost", value: "15000" },
      { label: "VAT", value: "18%" },
      { label: "Stock Value", value: "2550000" },
      { label: "Status", value: "IN STOCK" },
    ],
  },
];