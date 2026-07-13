// data/Billing/paymentData.ts
//
// ✅ UPDATED — every page now shows ONLY "CASH" and "CREDIT" as payment
// options (single select AND the multiple-payment modal both read from
// this `methods` list).

export const paymentData = {
  billing: {
    methods: ["CASH", "CREDIT"],
    showPaymentMethod: true,
    showMultipleMode: true,
    showAttachment: true,
    showNarration: true,
  },

  sales_return: {
    methods: ["CASH", "CREDIT"],
    showPaymentMethod: true,
    showMultipleMode: false,
    showAttachment: true,
    showNarration: true,
  },

  sales_order: {
    methods: ["CASH", "CREDIT"],
    showPaymentMethod: false,
    showMultipleMode: false,
    showAttachment: true,
    showNarration: true,
  },

  quotation: {
    methods: ["CASH", "CREDIT"],
    showPaymentMethod: true,
    showMultipleMode: false,
    showAttachment: true,
    showNarration: true,
  },

  delivery_note: {
    methods: ["CASH", "CREDIT"],
    showPaymentMethod: false,
    showMultipleMode: false,
    showAttachment: true,
    showNarration: true,
  },

  credit_note: {
    methods: ["CASH", "CREDIT"],
    showPaymentMethod: true,
    showMultipleMode: false,
    showAttachment: true,
    showNarration: true,
  },

  purchase: {
    methods: ["CASH", "CREDIT"],
    showPaymentMethod: true,
    showMultipleMode: true,
    showAttachment: true,
    showNarration: true,
  },

  purchase_return: {
    methods: ["CASH", "CREDIT"],
    showPaymentMethod: true,
    showMultipleMode: false,
    showAttachment: true,
    showNarration: true,
  },

  purchase_order: {
    methods: [],
    showPaymentMethod: false,
    showMultipleMode: false,
    showAttachment: true,
    showNarration: true,
  },

  debit_note: {
    methods: ["CASH", "CREDIT"],
    showPaymentMethod: true,
    showMultipleMode: false,
    showAttachment: true,
    showNarration: true,
  },

};
