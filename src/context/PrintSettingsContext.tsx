import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ReactNode } from "react";

import {
  getPrintSettings,
  savePrintSettings,
} from "../services/printSettingsService";
import type { DesignerSettings } from "../components/print/templateDesigner/designerTypes";
import type { BarcodeDesignerSettings } from "../components/print/settings/barcode/barcodeDesignerTypes";
import {
  defaultBarcodeSettings,
  normalizeBarcodeSettings,
} from "../components/print/settings/barcode/barcodeDesignerTypes";

export type PrintMode = "regular" | "thermal" | "dot_matrix";
export type PaperSize = "A4" | "A5" | "Letter" | "80mm" | "58mm";
export type InvoiceTemplate =
  | "classic"
  | "modern"
  | "compact"
  | "thermal"
  | "classic_bank_details"
  | "modern_bank_details"
  | "compact_bank_details";
export type SelectedPrintTemplate =
  | InvoiceTemplate
  | ThermalTemplate
  | DotMatrixTemplate
  | `custom:${number}`
  | `custom:thermal:${number}`
  | `custom:dot_matrix:${number}`
  | null;

export type ThermalTemplate =
  | "thermal_template_1"
  | "thermal_template_2"
  | "thermal_template_3"
  | "thermal_template_4"
  | "thermal_template_5"
  | "thermal_template_6";

export type DotMatrixTemplate =
  | "dot_matrix_1"
  | "dot_matrix_2"
  | "dot_matrix_3";

export type ThermalLogoPosition = "left" | "center" | "right";
export type ThermalFontSize = "small" | "normal" | "large";
export type ThermalItemLayout = "single_line" | "two_line";

type PrintSettings = {
  printMode: PrintMode;
  posPaperType: string;
  paperSize: PaperSize;
  invoiceTemplate: InvoiceTemplate;
  selectedTemplate: SelectedPrintTemplate;
  designerSettings: Partial<DesignerSettings> | null;
  // Per-document-category template selection (keyed by category name from ChooseTemplatePage)
  categoryTemplates: Record<string, SelectedPrintTemplate>;
  thermalTemplate: ThermalTemplate;

  // Barcode label designer (Settings > Print > BARCODE)
  barcodeSettings: BarcodeDesignerSettings;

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
  saveStatus: "idle" | "loading" | "saving" | "saved" | "error";
  updateSetting: <K extends keyof PrintSettings>(
    key: K,
    value: PrintSettings[K],
  ) => void;
};

const defaultSettings: PrintSettings = {
  printMode: "regular",
  posPaperType: "Thermal",
  paperSize: "A4",
  invoiceTemplate: "classic",
  selectedTemplate: null,
  designerSettings: null,
  categoryTemplates: {},
  thermalTemplate: "thermal_template_1",

  barcodeSettings: defaultBarcodeSettings,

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

const PrintSettingsContext = createContext<
  PrintSettingsContextType | undefined
>(undefined);

export function PrintSettingsProvider({ children }: { children: ReactNode }) {
  const hydrated = useRef(false);
  // Debounces the actual network PUT — every keystroke/slider-drag in the
  // Designer (font size, X/Y position, module width, margins, etc.) calls
  // updateSetting, which previously fired an immediate PUT of the entire
  // print-settings payload on every single change with no throttling.
  const saveDebounceTimer = useRef<number | undefined>(undefined);
  // Separate timer: just resets the "saved" status pill back to "idle" a
  // couple seconds after a successful save.
  const saveStatusTimer = useRef<number | undefined>(undefined);

  const [settings, setSettings] = useState<PrintSettings>(() => {
    const saved = localStorage.getItem("printSettings");

    if (!saved) return defaultSettings;

    return {
      ...defaultSettings,
      ...JSON.parse(saved),
    };
  });
  const [saveStatus, setSaveStatus] =
    useState<PrintSettingsContextType["saveStatus"]>("loading");

  useEffect(() => {
    let mounted = true;

    getPrintSettings()
      .then((response) => {
        const settingsRecord = response.data.data;
        const savedSettings =
          settingsRecord?.regular_settings?.global_settings;

        if (!mounted || !settingsRecord) return;

        setSettings((prev) => ({
          ...prev,
          ...(savedSettings || {}),
          selectedTemplate:
            (settingsRecord.selected_template as SelectedPrintTemplate) ??
            savedSettings?.selectedTemplate ??
            prev.selectedTemplate,
          designerSettings:
            (settingsRecord.designer_settings as Partial<DesignerSettings> | null) ??
            savedSettings?.designerSettings ??
            prev.designerSettings,
          barcodeSettings: normalizeBarcodeSettings(
            ((settingsRecord.barcode_settings as Record<string, unknown> | null)
              ?.barcode_panel as Partial<BarcodeDesignerSettings> | undefined) ??
              (savedSettings?.barcodeSettings as
                | Partial<BarcodeDesignerSettings>
                | undefined),
          ),
        }));
      })
      .catch(() => {
        // Local storage remains the offline/dev fallback.
      })
      .finally(() => {
        hydrated.current = true;
        setSaveStatus("idle");
      });

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    localStorage.setItem("printSettings", JSON.stringify(settings));

    if (!hydrated.current) return;

    setSaveStatus("saving");
    window.clearTimeout(saveDebounceTimer.current);
    window.clearTimeout(saveStatusTimer.current);

    saveDebounceTimer.current = window.setTimeout(() => {
      savePrintSettings({
        print_mode: settings.printMode,
        selected_template: settings.selectedTemplate,
        designer_settings: settings.designerSettings as Record<string, unknown> | null,
        barcode_settings: {
          barcode_panel: settings.barcodeSettings as unknown as Record<
            string,
            unknown
          >,
        },
        regular_settings: {
          global_settings: settings as unknown as Record<string, unknown>,
        },
      })
        .then(() => {
          setSaveStatus("saved");
          saveStatusTimer.current = window.setTimeout(() => {
            setSaveStatus("idle");
          }, 2000);
        })
        .catch(() => {
          setSaveStatus("error");
        });
    }, 600);

    return () => {
      window.clearTimeout(saveDebounceTimer.current);
    };
  }, [settings]);

  const updateSetting = <K extends keyof PrintSettings>(
    key: K,
    value: PrintSettings[K],
  ) => {
    setSettings((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const value = useMemo(
    () => ({
      settings,
      saveStatus,
      updateSetting,
    }),
    [settings, saveStatus],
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
    throw new Error(
      "usePrintSettings must be used inside PrintSettingsProvider",
    );
  }

  return context;
}
