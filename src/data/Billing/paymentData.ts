// data/paymentData.ts

import type { PageType } from "../../types/pageTypes";

const defaultMethods = ["CASH", "CREDIT"];

export type PaymentSectionConfig = {
  methods: string[];
  showPaymentMethod: boolean;
  showMultipleMode: boolean;
  showAttachment: boolean;
  showNarration: boolean;
};

export const paymentData: Partial<Record<PageType, PaymentSectionConfig>> = {
  billing: {
    methods: defaultMethods,
    showPaymentMethod: true,
    showMultipleMode: true,
    showAttachment: true,
    showNarration: true,
  },

  service_invoice: {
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

  stock_adjustment_create: {
    methods: [],
    showPaymentMethod: false,
    showMultipleMode: false,
    showAttachment: true,
    showNarration: true,
  },
};
