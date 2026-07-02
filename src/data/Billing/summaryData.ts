// data/Billing/summaryData.ts

export interface SummaryRow {

  label: string;

  value?: string;

  type?: "text" | "subTotal" | "tax" | "taxAmt" | "adjustment" | "discount" | "grandTotal";

  className?: string;
}

export interface SummaryConfig {

  rows: SummaryRow[];

  buttons: string[];
}

export const summaryData: Record<string, SummaryConfig> = {

  /* ====================================== */
  /* BILLING */
  /* ====================================== */

  billing: {

    rows: [

      {
        label: "Sub Total",
        value: "Enter Sub Total Value",
        type: "text",
      },

      {
        label: "Tax",
        type: "tax",
      },

      {
        label: "Tax Amt",
        value: "0.00",
        type: "text",
      },

      {
        label: "Adjustment Entry",
        value: "0.00",
        type: "adjustment",
      },

      {
        label: "Discount Amount",
        value: "0",
        type: "discount",
      },

      {
        label: "Grand Total (AED)",
        value: "0.00",
        type: "grandTotal",
      },

    ],

    buttons: ["draft", "submit"],
  },

  /* ====================================== */
  /* SALES RETURN */
  /* ====================================== */

  sales_return: {

    rows: [

      {
        label: "Sub Total",
        value: "Enter Sub Total Value",
        type: "text",
      },

      {
        label: "Tax",
        type: "tax",
      },

      {
        label: "Tax Amt",
        value: "0.00",
        type: "text",
      },

      {
        label: "Grand Total",
        value: "0.00",
        type: "grandTotal",
      },

    ],

    buttons: ["submit"],
  },

  /* ====================================== */
  /* QUOTATION */
  /* ====================================== */

  quotation: {

    rows: [

      {
        label: "Sub Total",
        value: "Enter Sub Total Value",
        type: "text",
      },

      {
        label: "Tax",
        type: "tax",
      },

      {
        label: "Tax Amt",
        value: "0.00",
        type: "text",
      },

      {
        label: "Adjustment Entry",
        value: "0.00",
        type: "adjustment",
      },

      {
        label: "Discount Amount",
        value: "0",
        type: "discount",
      },

      {
        label: "Grand Total",
        value: "0.00",
        type: "grandTotal",
      },

    ],

    buttons: ["draft", "submit"],
  },

  /* ====================================== */
  /* SALES ORDER */
  /* ====================================== */

  sales_order: {

    rows: [

      {
        label: "Sub Total",
        value: "Enter Sub Total Value",
        type: "text",
      },

      {
        label: "Tax",
        type: "tax",
      },

      {
        label: "Tax Amt",
        value: "0.00",
        type: "text",
      },

      {
        label: "Grand Total (AED)",
        value: "0.00",
        type: "grandTotal",
      },

    ],

    buttons: ["draft", "submit"],
  },

  /* ====================================== */
  /* DELIVERY NOTE */
  /* ====================================== */

  delivery_note: {

    rows: [

      {
        label: "Sub Total",
        value: "Enter Sub Total Value",
        type: "text",
      },

      {
        label: "Tax",
        type: "tax",
      },

      {
        label: "Tax Amt",
        value: "0.00",
        type: "text",
      },

      {
        label: "Grand Total (AED)",
        value: "0.00",
        type: "grandTotal",
      },

    ],

    buttons: ["draft", "submit"],
  },

  /* ====================================== */
  /* PROFORMA INVOICE */
  /* ====================================== */

  proforma_invoice: {

    rows: [

      {
        label: "Sub Total",
        value: "Enter Sub Total Value",
        type: "text",
      },

      {
        label: "Tax",
        type: "tax",
      },

      {
        label: "Tax Amt",
        value: "0.00",
        type: "text",
      },

      {
        label: "Adjustment Entry",
        value: "0.00",
        type: "adjustment",
      },

      {
        label: "Grand Total (AED)",
        value: "0.00",
        type: "grandTotal",
      },

    ],

    buttons: ["draft", "submit"],
  },

  /* ====================================== */
  /* CREDIT NOTE */
  /* ====================================== */

  credit_note: {

    rows: [

      {
        label: "Grand Total",
        value: "0.00",
        type: "grandTotal",
      },

    ],

    buttons: ["submit"],
  },

  /* ====================================== */
  /* PURCHASE */
  /* ====================================== */

  purchase: {
    rows: [
      { type: "subTotal", label: "Sub Total", value: "0.00" },
      { type: "tax", label: "Tax Exc", },
      { type: "taxAmt", label: "Tax Amount", value: "0.00" },
      { type: "adjustment", label: "Adjustment Entry", value: "0.00" },
      { type: "grandTotal", label: "Grand Total (INR)", value: "0.00" },
    ],
    buttons: ["Print Barcode Label", "Reset", "Save & Print", "Save"],
  },

  /* ====================================== */
  /* PURCHASE RETURN */
  /* ====================================== */

  purchase_return: {

    rows: [
      { label: "Sub Total", type: "subTotal" },
      { label: "Tax", type: "tax" },
      { label: "Tax Amt", type: "taxAmt" },
      { label: "Adjustment Entry", type: "adjustment" },
      { label: "Grand Total", type: "grandTotal" },
    ],
    buttons: ["Reset", "Save & Print", "Save"],
  },

  /* ====================================== */
  /* PURCHASE ORDER */
  /* ====================================== */

  purchase_order: {
    rows: [
      { type: "subTotal", label: "Sub Total", value: "0.00" },
      { type: "tax", label: "Tax Exc", },
      { type: "taxAmt", label: "Tax Amt", value: "0.00" },
      { type: "grandTotal", label: "Grand Total", value: "0.00" },
    ],
    buttons: ["Reset", "Save & Print", "Save"],
  },

  /* ====================================== */
  /* DEBIT NOTE */
  /* ====================================== */

  debit_note: {

    rows: [

      {
        label: "Grand Total",
        value: "0.00",
        type: "grandTotal",
      },

    ],

    buttons: ["submit"],
  },

};