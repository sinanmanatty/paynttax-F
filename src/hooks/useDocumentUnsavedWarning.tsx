import { useUnsavedNavigationWarning } from "./useUnsavedNavigationWarning";

type DocumentUnsavedWarningOptions = {
  formState: Record<string, any>;
  pageName: string;
  prefillItems?: any[] | null;
  totals?: Array<number | undefined | null>;
  defaultValues?: Record<string, any>;
};

const sharedDefaultKeys = new Set([
  "credit_period",
  "sales_ledger",
  "purchase_ledger",
  "pricelist",
]);

// Employee and stock location are pre-filled from the user's saved preference when a
// document opens, so they are not changes the user made.
export const preferenceDefaultKeys = new Set([
  "employee_id",
  "employee_name",
  "stock_location_id",
  "stock_location_name",
]);

const generatedDocumentKeys = new Set([
  "invoice_no",
  "quotation_no",
  "order_no",
  "note_no",
  "return_no",
  "purchase_no",
  "proforma_no",
]);

function isEmptyValue(value: any) {
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === "number") return value === 0;
  if (typeof value === "string") return value.trim() === "";
  return !value;
}

function valuesMatchDefault(value: any, defaultValue: any) {
  if (Array.isArray(value) && Array.isArray(defaultValue)) {
    return value.length === defaultValue.length;
  }
  return String(value ?? "") === String(defaultValue ?? "");
}

export function hasMeaningfulDocumentValue(
  formState: Record<string, any>,
  defaultValues: Record<string, any> = {},
) {
  return Object.entries(formState || {}).some(([key, value]) => {
    if (sharedDefaultKeys.has(key)) return false;
    if (preferenceDefaultKeys.has(key)) return false;
    if (generatedDocumentKeys.has(key)) return false;
    if (key in defaultValues && valuesMatchDefault(value, defaultValues[key])) {
      return false;
    }
    return !isEmptyValue(value);
  });
}

export function useDocumentUnsavedWarning({
  formState,
  pageName,
  prefillItems,
  totals = [],
  defaultValues = {},
}: DocumentUnsavedWarningOptions) {
  const hasUnsavedChanges =
    hasMeaningfulDocumentValue(formState, defaultValues) ||
    Boolean(prefillItems?.length) ||
    totals.some((value) => Number(value || 0) !== 0);

  return useUnsavedNavigationWarning(hasUnsavedChanges, pageName);
}
