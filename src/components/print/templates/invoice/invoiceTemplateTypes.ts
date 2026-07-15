export type InvoiceItem = {
  name: string;
  description: string;
  qty: number;
  price: number;
  tax: number;
  total: number;
};

export type InvoiceTemplateProps = {
  companyName: string;
  companyAddress: string;
  companyPhone: string;
  trn: string;
  customerName: string;
  customerAddress: string;
  customerPhone: string;
  invoiceNo: string;
  invoiceDate: string;
  dueDate: string;
  paymentMode: string;
  salesman: string;
  items: InvoiceItem[];
  subtotal: number;
  taxAmount: number;
  discount: number;
  total: number;
  amountInWords: string;
  terms: string;
};

export const formatMoney = (amount: number | null | undefined) =>
  `AED ${(amount ?? 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
