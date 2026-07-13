import type { InvoiceTemplateProps } from "./invoiceTemplateTypes";

export const invoiceData: InvoiceTemplateProps = {
  companyName: "PAYNTTAX ERP",
  companyAddress: "Dubai Main Branch, UAE",
  companyPhone: "+971 4 000 000",
  trn: "100000000000003",
  customerName: "John Doe",
  customerAddress: "Kerala, India",
  customerPhone: "+91 98765 43210",
  invoiceNo: "INV-1001",
  invoiceDate: "29/06/2026",
  dueDate: "29/06/2026",
  paymentMode: "Cash",
  salesman: "Admin",
  items: [
    {
      name: "Laptop",
      description: "Dell Latitude Business Series",
      qty: 1,
      price: 50000,
      tax: 2500,
      total: 52500,
    },
    {
      name: "Mouse",
      description: "Wireless Optical Mouse",
      qty: 2,
      price: 750,
      tax: 75,
      total: 1575,
    },
    {
      name: "Keyboard",
      description: "Mechanical Keyboard",
      qty: 1,
      price: 2200,
      tax: 110,
      total: 2310,
    },
  ],
  subtotal: 53700,
  taxAmount: 2685,
  discount: 500,
  total: 55885,
  amountInWords: "Fifty Five Thousand Eight Hundred Eighty Five Only",
  terms:
    "Goods once sold will not be taken back. Warranty as per manufacturer policy.",
};
