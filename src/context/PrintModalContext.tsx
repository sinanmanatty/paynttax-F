import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";

import type { ReactNode } from "react";

export type PrintType =
  | "bank"
  | "customer"
  | "supplier"
  | "employee"
  | "user"
  | "branch"
  | "unit"
  | "barcode_series"
  | "category"
  | "ledger"
  | "tax_model"
  | "tax"
  | "vehicle"
  | "stockLocation"
  | "counter"
  | "department"
  | "account_group"
  | "report"
  | "invoice"
  | "purchase"
  | "sales_return"
  | "purchase_return"
  | "quotation"
  | "sales_order"
  | "purchase_order"
  | "delivery_note"
  | "proforma_invoice"
  | "service_invoice"
  | "voucher"
  | "stock"
  | "kot"
  | "floor"
  | "section"
  | "table"
  | "chair"
  | "order-type"
  | "charge-type"
  | "kitchen"
  | "preparation-message"
  | "transaction_report"
  | "barcode";

type PrintModalContextType = {
  isOpen: boolean;
  printType: PrintType | null;
  printData: unknown;
  openPrintForm: (type: PrintType, data?: unknown) => void;
  closePrintForm: () => void;
};

const PrintModalContext = createContext<PrintModalContextType | undefined>(
  undefined,
);

export function PrintModalProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [printType, setPrintType] = useState<PrintType | null>(null);
  const [printData, setPrintData] = useState<unknown>(null);

  const openPrintForm = useCallback((type: PrintType, data?: unknown) => {
    setPrintType(type);
    setPrintData(data ?? null);
    setIsOpen(true);
  }, []);

  const closePrintForm = useCallback(() => {
    setIsOpen(false);
    setPrintType(null);
    setPrintData(null);
  }, []);

  const value = useMemo(
    () => ({
      isOpen,
      printType,
      printData,
      openPrintForm,
      closePrintForm,
    }),
    [isOpen, printType, printData, openPrintForm, closePrintForm],
  );

  return (
    <PrintModalContext.Provider value={value}>
      {children}
    </PrintModalContext.Provider>
  );
}

export function usePrintModal() {
  const context = useContext(PrintModalContext);

  if (!context) {
    throw new Error("usePrintModal must be used inside PrintModalProvider");
  }

  return context;
}
