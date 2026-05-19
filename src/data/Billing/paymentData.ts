// data/paymentData.ts

export const paymentData = {

  billing: {
    methods: ["CASH", "BANK", "CARD"],
    showPaymentMethod: true,
    showMultipleMode: true,
    showAttachment: true,
    showNarration: true,
  },

  sales_return: {
    methods: ["CASH", "BANK", "CARD"],
    showPaymentMethod: true,
    showMultipleMode: false,
    showAttachment: true,
    showNarration: true,
  },

  sales_order: {
    methods: ["CASH", "BANK", "CARD"],
    showPaymentMethod: false,
    showMultipleMode: false,
    showAttachment: true,
    showNarration: true,
  },

  quotation: {
    methods: ["CASH", "BANK", "CARD"],
    showPaymentMethod: true,
    showMultipleMode: false,
    showAttachment: true,
    showNarration: true,
  },

  delivery_note: {
    methods: ["CASH", "BANK", "CARD"],
    showPaymentMethod: false,
    showMultipleMode: false,
    showAttachment: true,
    showNarration: true,
  },

  credit_note: {
    methods: ["CASH", "BANK", "CARD"],
    showPaymentMethod: true,
    showMultipleMode: false,
    showAttachment: true,
    showNarration: true,
  },

  purchase: {
    methods: ["CASH", "BANK", "CARD"],
    showPaymentMethod: true,
    showMultipleMode: true,
    showAttachment: true,
    showNarration: true,
  },

  purchase_return: {
    methods: ["CASH", "BANK", "CARD"],
    showPaymentMethod: true,
    showMultipleMode: false,
    showAttachment: true,
    showNarration: true,
  },

  purchase_order: {
    methods: ["CASH", "BANK", "CARD"],
    showPaymentMethod: false,
    showMultipleMode: false,
    showAttachment: true,
    showNarration: true,
  },

  debit_note: {
    methods: ["CASH", "BANK", "CARD"],
    showPaymentMethod: true,
    showMultipleMode: false,
    showAttachment: true,
    showNarration: true,
  },



};