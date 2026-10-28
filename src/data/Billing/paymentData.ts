// data/paymentData.ts

import type { PageType } from "../../types/pageTypes";

const defaultMethods = ["CASH", "CREDIT"];

// Sales Return posts to schemas/billing/salesReturnSchema.py :: SalesReturnCreate
// .refund_method, which the backend validates against a fixed enum:
// ("CASH", "BANK", "CREDIT_NOTE", "MULTIPLE"). It does not accept "CREDIT" —
// that value belongs to the unrelated, unvalidated `payment_method` field
// used by Invoice/Purchase/etc, hence the separate list here rather than
// reusing defaultMethods.
const salesReturnMethods = ["CASH", "CREDIT_NOTE"];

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
    // Hidden: Service Invoice has no attachment storage, so uploads were lost on save.
    showAttachment: false,
    showNarration: true,
  },

  sales_return: {
    methods: salesReturnMethods,
    showPaymentMethod: true,
    showMultipleMode: true,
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
    // "BANK" is a fixed payment MODE, not a bank name — which specific
    // Bank it resolves to (Primary, or an explicit Change) is handled by
    // PaymentSection/MultiplePaymentModal, never by listing bank names
    // here as if they were separate modes.
    methods: [...defaultMethods, "BANK"],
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
