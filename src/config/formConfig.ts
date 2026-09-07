// config/formConfig.ts

import type { PageType } from "../types/pageTypes";

// Not every PageType has a filter-form entry (most report/creation/admin
// pages don't use FilterForm at all) -- keyed as Partial. Entry shape
// varies per page (flat `fields`, sectioned `sections`, or `custom`
// layout marker), matching the `any`-typed field access already used by
// the FilterForm consumer.
export const formConfig: Partial<Record<PageType, any>> = {
  billing: {
    grid: 4,
    fields: [
      { type: "input", placeholder: "Customer ID" },
      { type: "select", placeholder: "Select Customer" },
      { type: "input", placeholder: "TRN No" },
      { type: "input", placeholder: "Phone No" },
      { type: "input", placeholder: "Scan Item..." },
      { type: "select", placeholder: "Employee" },
      { type: "input", placeholder: "Email" },
      { type: "toggle", colSpan: 4 },
    ],
  },

  quotation: {
    grid: 4,
    fields: [
      { type: "input", placeholder: "Customer ID" },
      { type: "select", placeholder: "Select Customer" },
      { type: "input", placeholder: "TRN No" },
      { type: "input", placeholder: "Email" },
      { type: "input", placeholder: "Phone" },
      { type: "input", placeholder: "Scan SKU..." },
      { type: "select", placeholder: "Employee" },
      { type: "toggle", colSpan: 4 },
    ],
  },

  sales_order: {
    grid: 4,
    fields: [
      { type: "input", placeholder: "TRN Number" },
      { type: "input", placeholder: "Customer ID" },
      { type: "input", placeholder: "Phone" },
      { type: "input", placeholder: "Email" },
      { type: "select", placeholder: "Customer" },
      { type: "input", placeholder: "Scan SKU..." },
      { type: "select", placeholder: "Employee" },
      { type: "toggle", colSpan: 4 },
    ],
  },

  delivery_note: {
    grid: 4,
    fields: [
      { type: "input", placeholder: "Phone" },
      { type: "input", placeholder: "Customer ID" },
      { type: "input", placeholder: "TRN Number" },
      { type: "input", placeholder: "Email" },
      { type: "input", placeholder: "Landmark" },
      { type: "input", placeholder: "Delivery Date" },
      { type: "select", placeholder: "Location" },
      { type: "select", placeholder: "Area" },
      { type: "select", placeholder: "Villa No" },
      { type: "input", placeholder: "Flat No" },
      { type: "input", placeholder: "Barcode" },
      { type: "toggle", colSpan: 4 },
    ],
  },

  proforma_invoice: {
    grid: 4,
    fields: [
      { type: "input", placeholder: "Customer ID" },
      { type: "input", placeholder: "TRN Number" },
      { type: "input", placeholder: "Phone" },
      { type: "input", placeholder: "Email" },
      { type: "input", placeholder: "Barcode" },
      { type: "select", placeholder: "Employee" },
      { type: "select", placeholder: "Customer" },
      { type: "toggle", colSpan: 4 },
    ],
  },

  purchase_order: {
    grid: 4,
    fields: [
      { type: "input", placeholder: "Bill Number", readOnly: true }, // auto PO-0001
      { type: "select", placeholder: "Select Supplier" }, // SupplierSelect
      { type: "input", placeholder: "Delivery Date", inputType: "date" },
      { type: "input", placeholder: "Comment" },
    ],
  },

  purchase: {
    grid: 4,
    fields: [
      { type: "input", placeholder: "Bill Number", readOnly: true }, // auto PINV-0001
      { type: "select", placeholder: "Select Supplier" }, // SupplierSelect
      { type: "input", placeholder: "Invoice Number" },
      { type: "input", placeholder: "Invoice Date", inputType: "date" },
      { type: "input", placeholder: "Purchase Order Number" },
      { type: "input", placeholder: "Purchase Order Date", inputType: "date" },
    ],
  },

  purchase_return: {
    grid: 4,
    sections: [
      {
        fields: [
          { type: "input", placeholder: "Receipt No" },
          { type: "select", placeholder: "Product" },
        ],
      },
      {
        fields: [{ type: "checkbox", label: "Generate Debit Note" }],
      },
    ],
  },

  sales_return: {
    grid: 4,
    sections: [
      {
        fields: [
          { type: "select", placeholder: "Transaction ID" },
          { type: "select", placeholder: "Product" },
        ],
      },
      {
        fields: [{ type: "checkbox", label: "Create Credit Note" }],
      },
    ],
  },

  credit_note: {
    grid: 4,
    fields: [
      { type: "select", placeholder: "Transaction ID" },
      { type: "select", placeholder: "Product" },
    ],
  },

  debit_note: {
    grid: 4,
    fields: [
      { type: "select", placeholder: "Transaction ID" },
      { type: "select", placeholder: "Product" },
    ],
  },

  transaction_report: {
    grid: 6,
    fields: [
      { type: "date", label: "From" },
      { type: "date", label: "To" },
      { type: "select", label: "Customer" },
      { type: "select", label: "Payment Type" },
      { type: "select", label: "Status" },
      { type: "buttons" },
    ],
  },

  stock: {
    custom: "stock", // 🔥 special layout
  },
};
