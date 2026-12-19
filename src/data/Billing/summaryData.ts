// data/Billing/summaryData.ts

export interface SummaryRow {
  label: string;
  value?: string;
  type?:
    | "text"
    | "subTotal"
    | "taxableAmount"
    | "tax"
    | "taxAmt"
    | "landedCost"
    | "adjustment"
    | "discount"
    | "offerDiscount"
    | "grandTotal";
  className?: string;
}

export interface SummaryConfig {
  rows: SummaryRow[];
  buttons: string[];
}

export const summaryData: Record<string, SummaryConfig> = {
  /* ====================================== */
  /* BILLING                                */
  /* ====================================== */

  billing: {
    rows: [
      { label: "Sub Total", type: "subTotal" },
      { label: "Taxable Amount", type: "taxableAmount" },
      { label: "Tax Amt", type: "taxAmt" },
      { label: "Adjustment Entry", type: "adjustment" },
      { label: "Discount Amount", type: "discount" },
      { label: "Grand Total", type: "grandTotal" },
    ],
    buttons: ["draft", "submit"],
  },

  service_invoice: {
    rows: [
      { label: "Sub Total", type: "subTotal" },
      { label: "Taxable Amount", type: "taxableAmount" },
      { label: "Tax Amt", type: "taxAmt" },
      { label: "Adjustment Entry", type: "adjustment" },
      { label: "Discount Amount", type: "discount" },
      { label: "Grand Total", type: "grandTotal" },
    ],
    buttons: ["draft", "submit"],
  },

  /* ====================================== */
  /* SALES RETURN                           */
  /* ====================================== */

  sales_return: {
    rows: [
      { label: "Sub Total", type: "subTotal" },
      { label: "Taxable Amount", type: "taxableAmount" },
      { label: "Tax Amt", type: "taxAmt" },
      { label: "Grand Total", type: "grandTotal" },
    ],
    buttons: ["submit"],
  },

  /* ====================================== */
  /* QUOTATION                              */
  /* ====================================== */

  quotation: {
    rows: [
      { label: "Sub Total", type: "subTotal" },
      { label: "Taxable Amount", type: "taxableAmount" },
      { label: "Tax Amt", type: "taxAmt" },
      { label: "Adjustment Entry", type: "adjustment" },
      { label: "Discount Amount", type: "discount" },
      { label: "Grand Total", type: "grandTotal" },
    ],
    buttons: ["draft", "submit"],
  },

  /* ====================================== */
  /* SALES ORDER                            */
  /* ====================================== */

  sales_order: {
    rows: [
      { label: "Sub Total", type: "subTotal" },
      { label: "Taxable Amount", type: "taxableAmount" },
      { label: "Tax Amt", type: "taxAmt" },
      { label: "Grand Total", type: "grandTotal" },
    ],
    buttons: ["draft", "submit"],
  },

  /* ====================================== */
  /* DELIVERY NOTE                          */
  /* ====================================== */

  delivery_note: {
    rows: [
      { label: "Sub Total", type: "subTotal" },
      { label: "Taxable Amount", type: "taxableAmount" },
      { label: "Tax Amt", type: "taxAmt" },
      { label: "Grand Total", type: "grandTotal" },
    ],
    buttons: ["draft", "submit"],
  },

  /* ====================================== */
  /* PROFORMA INVOICE                       */
  /* ====================================== */

  proforma_invoice: {
    rows: [
      { label: "Sub Total", type: "subTotal" },
      { label: "Taxable Amount", type: "taxableAmount" },
      { label: "Tax Amt", type: "taxAmt" },
      { label: "Adjustment Entry", type: "adjustment" },
      { label: "Grand Total", type: "grandTotal" },
    ],
    buttons: ["draft", "submit"],
  },

  /* ====================================== */
  /* CREDIT NOTE                            */
  /* ====================================== */

  credit_note: {
    rows: [{ label: "Grand Total", type: "grandTotal" }],
    buttons: ["submit"],
  },

  /* ====================================== */
  /* PURCHASE                               */
  /* ====================================== */

  purchase: {
    rows: [
      { label: "Sub Total", type: "subTotal" },
      { label: "Taxable Amount", type: "taxableAmount" },
      { label: "Tax Amt", type: "taxAmt" },
      { label: "Adjustment Entry", type: "adjustment" },
      { label: "Grand Total", type: "grandTotal" },
    ],
    buttons: ["Print Barcode Label", "Reset", "Save & Print", "Save"],
  },

  /* ====================================== */
  /* PURCHASE RETURN                        */
  /* ====================================== */

  purchase_return: {
    rows: [
      { label: "Sub Total", type: "subTotal" },
      { label: "Taxable Amount", type: "taxableAmount" },
      { label: "Tax Amt", type: "taxAmt" },
      { label: "Adjustment Entry", type: "adjustment" },
      { label: "Grand Total", type: "grandTotal" },
    ],
    buttons: ["Reset", "Save & Print", "Save"],
  },

  /* ====================================== */
  /* PURCHASE ORDER                         */
  /* ====================================== */

  purchase_order: {
    rows: [
      { label: "Sub Total", type: "subTotal" },
      { label: "Taxable Amount", type: "taxableAmount" },
      { label: "Tax Amt", type: "taxAmt" },
      { label: "Grand Total", type: "grandTotal" },
    ],
    buttons: ["Reset", "Save & Print", "Save"],
  },

  /* ====================================== */
  /* DEBIT NOTE                             */
  /* ====================================== */

  debit_note: {
    rows: [{ label: "Grand Total", type: "grandTotal" }],
    buttons: ["submit"],
  },
};
