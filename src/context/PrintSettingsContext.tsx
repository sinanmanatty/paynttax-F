import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";

export type PrintMode = "regular" | "thermal" | "dot_matrix";
export type PaperSize = "A4" | "A5" | "Letter" | "80mm" | "58mm";
export type InvoiceTemplate = "classic" | "modern" | "compact" | "thermal";

export type ThermalTemplate =
  | "thermal_template_1"
  | "thermal_template_2"
  | "thermal_template_3"
  | "thermal_template_4"
  | "thermal_template_5"
  | "thermal_template_6";

export type ThermalLogoPosition = "left" | "center" | "right";
export type ThermalFontSize = "small" | "normal" | "large";
export type ThermalItemLayout = "single_line" | "two_line";

type PrintSettings = {
  printMode: PrintMode;
  posPaperType: string;
  paperSize: PaperSize;
  invoiceTemplate: InvoiceTemplate;
  thermalTemplate: ThermalTemplate;

  salesTerms: boolean;
  posTerms: boolean;
  serviceTerms: boolean;
  quotationTerms: boolean;
  deliveryNoteTerms: boolean;

  makeThermalDefault: boolean;
  hideThermalHeader: boolean;
  hideThermalFooter: boolean;
  thermalPreviousBalance: boolean;
  thermalOutstandingBalance: boolean;
  thermalSalesTerms: boolean;
  thermalNarration: boolean;
  thermalPosTerms: boolean;
  thermalFooterImage: boolean;

  thermalHeaderText: string;
  thermalFooterText: string;
  thermalReceiptWidth: "58mm" | "80mm";
  thermalShowLogo: boolean;
  thermalShowTax: boolean;
  thermalShowBarcode: boolean;
  thermalShowCustomer: boolean;
  thermalShowItemDescription: boolean;

  thermalLogoText: string;
  thermalLogoPosition: ThermalLogoPosition;
  thermalBranchText: string;
  thermalTaxText: string;
  thermalFontSize: ThermalFontSize;
  thermalItemLayout: ThermalItemLayout;
  thermalShowCustomerPhone: boolean;
  thermalShowQty: boolean;
  thermalShowRate: boolean;
  thermalShowDiscount: boolean;
  thermalShowQrCode: boolean;
};

type PrintSettingsContextType = {
  settings: PrintSettings;
  updateSetting: <K extends keyof PrintSettings>(
    key: K,
    value: PrintSettings[K]
  ) => void;
};

const defaultSettings: PrintSettings = {
  printMode: "regular",
  posPaperType: "Thermal",
  paperSize: "A4",
  invoiceTemplate: "classic",
  thermalTemplate: "thermal_template_1",

  salesTerms: false,
  posTerms: false,
  serviceTerms: false,
  quotationTerms: true,
  deliveryNoteTerms: true,

  makeThermalDefault: false,
  hideThermalHeader: false,
  hideThermalFooter: false,
  thermalPreviousBalance: false,
  thermalOutstandingBalance: false,
  thermalSalesTerms: false,
  thermalNarration: false,
  thermalPosTerms: false,
  thermalFooterImage: false,

  thermalHeaderText: "PAYNTTAX ERP",
  thermalFooterText: "Thank you, visit again",
  thermalReceiptWidth: "80mm",
  thermalShowLogo: true,
  thermalShowTax: true,
  thermalShowBarcode: false,
  thermalShowCustomer: true,
  thermalShowItemDescription: true,

  thermalLogoText: "LOGO",
  thermalLogoPosition: "center",
  thermalBranchText: "Dubai Main Branch, UAE",
  thermalTaxText: "TRN: 100000000000003",
  thermalFontSize: "normal",
  thermalItemLayout: "two_line",
  thermalShowCustomerPhone: true,
  thermalShowQty: true,
  thermalShowRate: true,
  thermalShowDiscount: true,
  thermalShowQrCode: false,
};

const PrintSettingsContext = createContext<PrintSettingsContextType | undefined>(
  undefined
);

export function PrintSettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<PrintSettings>(() => {
    const saved = localStorage.getItem("printSettings");

    if (!saved) return defaultSettings;

    return {
      ...defaultSettings,
      ...JSON.parse(saved),
    };
  });

  useEffect(() => {
    localStorage.setItem("printSettings", JSON.stringify(settings));
  }, [settings]);

  const updateSetting = <K extends keyof PrintSettings>(
    key: K,
    value: PrintSettings[K]
  ) => {
    setSettings((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const value = useMemo(
    () => ({
      settings,
      updateSetting,
    }),
    [settings]
  );

  return (
    <PrintSettingsContext.Provider value={value}>
      {children}
    </PrintSettingsContext.Provider>
  );
}

export function usePrintSettings() {
  const context = useContext(PrintSettingsContext);

  if (!context) {
    throw new Error("usePrintSettings must be used inside PrintSettingsProvider");
  }

  return context;
}