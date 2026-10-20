/** Retired tender codes remain readable on historical documents only. */
export const isRetiredPaymentMode = (mode: string) => mode.trim().toUpperCase() === "CUSTOMER_CREDIT";

export const activePaymentModes = (modes: string[]) => modes.filter((mode) => !isRetiredPaymentMode(mode));

export const hasRetiredPayment = (method: string, payments: { mode: string }[]) =>
  isRetiredPaymentMode(method) || payments.some((payment) => isRetiredPaymentMode(payment.mode));
