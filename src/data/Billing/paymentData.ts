// data/paymentData.ts

const defaultMethods = ["CASH", "CREDIT"];

export const paymentData = {
  billing: {
    methods: defaultMethods,
    showPaymentMethod: true,
    showMultipleMode: true,
    showAttachment: true,
    showNarration: true,
  },

  sales_return: {
    methods: defaultMethods,
    showPaymentMethod: true,
    showMultipleMode: false,
    showAttachment: true,
    showNarration: true,
  },

  sales_order: {
    methods: defaultMethods,
    showPaymentMethod: false,
    showMultipleMode: false,
    showAttachment: true,
    showNarration: true,
  },

  quotation: {
    methods: defaultMethods,
    showPaymentMethod: true,
    showMultipleMode: false,
    showAttachment: true,
    showNarration: true,
  },

  delivery_note: {
    methods: defaultMethods,
    showPaymentMethod: false,
    showMultipleMode: false,
    showAttachment: true,
    showNarration: true,
  },

  credit_note: {
    methods: defaultMethods,
    showPaymentMethod: true,
    showMultipleMode: false,
    showAttachment: true,
    showNarration: true,
  },

  purchase: {
    methods: defaultMethods,
    showPaymentMethod: true,
    showMultipleMode: true,
    showAttachment: true,
    showNarration: true,
  },

  purchase_return: {
    methods: defaultMethods,
    showPaymentMethod: true,
    showMultipleMode: false,
    showAttachment: true,
    showNarration: true,
  },

  purchase_order: {
    methods: defaultMethods,
    showPaymentMethod: false,
    showMultipleMode: false,
    showAttachment: true,
    showNarration: true,
  },

  debit_note: {
    methods: defaultMethods,
    showPaymentMethod: true,
    showMultipleMode: false,
    showAttachment: true,
    showNarration: true,
  },
};
