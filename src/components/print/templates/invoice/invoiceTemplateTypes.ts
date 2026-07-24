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
  bankDetails?: {
    bankName?: string;
    accountName?: string;
    accountNumber?: string;
    iban?: string;
    swift?: string;
    branch?: string;
  } | null;
  salesman: string;
  items: InvoiceItem[];
  subtotal: number;
  taxAmount: number;
  discount: number;
  total: number;
  amountInWords: string;
  terms: string;
  /** Optional override for the document title shown in the template header.
   *  Defaults to the template's built-in title (e.g. "TAX INVOICE").
   *  Pass "Proforma Invoice" when printing a proforma. */
  documentTitle?: string;
};

export const formatMoney = (amount: number | null | undefined) =>
  `AED ${(amount ?? 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
