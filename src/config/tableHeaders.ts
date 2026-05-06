// config/tableHeaders.ts

export const tableHeaders = {
  billing: [
    "DESCRIPTION", "QTY", "UNIT", "RATE", "EXCL. RATE", "DISCOUNT",
    "TAX (%)", "TAX AMT", "NET RATE", "TOTAL AMT", "TOTAL W/O DISC", "ACT",
  ],

  sales_return: [
    "TRANSACTION ID", "DESCRIPTION", "TOTAL QTY", "RETURN QTY", "UNIT",
    "RATE", "INCLUSIVE RATE", "TAX (%)", "TOTAL TAX AMOUNT", "NET RATE",
    "DISCOUNT (%)", "TOTAL AMOUNT", "TOTAL AMOUNT W/O DISCOUNT", "ACTION",
  ],

  quotation: [
    "DESCRIPTION", "QTY", "UNIT", "RATE", "INC. RATE",
    "DISC (%)", "TAX (%)", "TOTAL TAX", "NET RATE", "AMOUNT", "ACTION",
  ],

  sales_order: [
    "PRODUCT", "QTY", "UNIT", "RATE", "INCLUSIVE RATE", "DISCOUNT (%)",
    "VAT (%)", "VAT AMOUNT", "NET RATE", "TOTAL AMOUNT", "TOTAL W/O DISC", "ACTIONS",
  ],

  delivery_note: [
    "DESCRIPTION", "QTY", "UNIT", "RATE", "INCL. RATE", "DISC (%)",
    "VAT (%)", "TOTAL VAT", "NET RATE", "TOTAL AMT", "TOTAL W/O DISC", "ACTION",
  ],

  proforma_invoice: [
    "PRODUCT", "QTY", "UNIT", "RATE", "INCLUSIVE RATE", "DISCOUNT (%)",
    "VAT (%)", "VAT AMOUNT", "NET RATE", "TOTAL AMOUNT", "TOTAL W/O DISC", "ACTIONS",
  ],

  credit_note: [
    "TOTAL QTY", "DESCRIPTION", "QTY", "UNIT", "PREV. RATE", "RATE",
    "VAT(%)", "TOTAL VAT", "NET RATE", "DISCOUNT", "TOTAL AMT", "W/O DISC", "CN AMT", "ACTION",
  ],

  purchase: [
    "SL NO", "PRODUCT", "BUY COST", "VAT(%)", "RATE", "SELLING COST", "MODE",
    "QUANTITY", "UNIT", "TOTAL W/O VAT", "TOTAL W VAT", "ACTION",
  ],

  purchase_return: [
    "RECEIPT NO", "TOTAL QTY", "COMMENT", "PRODUCT", "QTY", "UNIT", "BUY COST", "VAT(%)",
    "RATE", "AMT (EX-VAT)", "AMT (INC-VAT)", "SUPPLIER NAME", "ACTION",
  ],

  purchase_order: [
    "SL NO", "PRODUCT", "BUY COST", "VAT(%)", "RATE", "SELLING COST",
    "MODE", "QUANTITY", "UNIT", "TOTAL W/O VAT", "TOTAL W VAT", "ACTION",
  ],

  debit_note: [
    "TOTAL QTY", "DESCRIPTION", "QTY", "UNIT", "PREV. RATE", "RATE",
    "VAT(%)", "TOTAL VAT", "NET RATE", "DISCOUNT", "TOTAL AMT", "W/O DISC", "DN AMT", "ACTION",
  ],

  transactionHeaders: [
    "INVOICE NO", "DATE & TIME", "CUSTOMER", "METHOD",
    "TOTAL", "DISCOUNT", "VAT", "NET TOTAL", "STATUS", "ACTION",
  ],

}