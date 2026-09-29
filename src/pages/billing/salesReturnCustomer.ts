import { CASH_SALE_ID } from "../../components/Billing/CustomerSelect";

// Same cash-sale convention as billingPage: no customer_id, customer_name
// "Cash Sale". Backend SalesReturnCreate.customer_id is Optional.
export const CASH_SALE_NAME = "Cash Sale";

type CustomerState = { customer_id?: unknown; customer_name?: unknown };

export const isCashSaleSelection = (s: CustomerState): boolean =>
  !s.customer_id && s.customer_name === CASH_SALE_NAME;

/** true when a real customer OR an explicit Cash Sale is selected. */
export const hasReturnCustomer = (s: CustomerState): boolean =>
  !!s.customer_id || isCashSaleSelection(s);

/** Real customer -> Number(id); Cash Sale -> undefined. Never 0. */
export const resolveReturnCustomerId = (s: CustomerState): number | undefined =>
  s.customer_id ? Number(s.customer_id) : undefined;

export { CASH_SALE_ID };
