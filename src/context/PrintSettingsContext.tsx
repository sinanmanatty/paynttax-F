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
import { fetchCompanyProfile } from "../utils/printCompanyProfile";
import {
  deriveModeTemplates,
  type ModeTemplates,
} from "../utils/printTemplateResolution";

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
  // true (default): report/history print buttons show the A4/Thermal/Dot
  // Matrix chooser. false: they print straight away with printMode.
  askPrinterType: boolean;
  posPaperType: string;
  paperSize: PaperSize;
  invoiceTemplate: InvoiceTemplate;
  selectedTemplate: SelectedPrintTemplate;
  // Independent thermal / dot-matrix picks. Before this existed they were
  // written into selectedTemplate, so picking one overwrote the others. A
  // legacy mode pick still in selectedTemplate is copied here on load.
  modeTemplates: ModeTemplates;
  designerSettings: Partial<DesignerSettings> | null;
  // Per-document-category template selection (keyed by category name from ChooseTemplatePage).
  // A value of `null` is an explicit tombstone — see handleClearCategoryTemplate
  // in chooseTemplatePage.tsx and _deep_merge in printSettingsRepository.py —
  // it means "deletion of this key", not "no selection made". Omitting the
  // key entirely (rather than sending null) does NOT delete it server-side.
  categoryTemplates: Record<string, SelectedPrintTemplate | null>;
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
  // Legacy field name — actually gates the "Paymode" row in
  // ThermalReceiptPreview.tsx, not a barcode. Kept only so existing
  // tenant data keeps round-tripping; the renderer now reads
  // thermalShowPaymode below. See thermalShowPaymode hydration fallback
  // in PrintSettingsProvider for the compatibility path.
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
  // Canonical replacement for the misnamed thermalShowBarcode. Gates the
  // "Paymode" row in ThermalReceiptPreview.tsx.
  thermalShowPaymode: boolean;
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
  askPrinterType: true,
  posPaperType: "Thermal",
  paperSize: "A4",
  invoiceTemplate: "classic",
  selectedTemplate: null,
  modeTemplates: {},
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
  thermalShowPaymode: false,
};

const PrintSettingsContext = createContext<
  PrintSettingsContextType | undefined
>(undefined);

export function PrintSettingsProvider({ children }: { children: ReactNode }) {
  // Old `hydrated` gate blocked EVERY save until the initial getPrintSettings()
  // fetch resolved — including real user edits made while that fetch was
  // still in flight (picking a category template right after page load,
  // fast typers on the Designer tab). Those edits updated local state and
  // showed "Selected" in the UI, but the save effect below silently
  // no-op'd for them and never retried — the pick was gone the moment the
  // in-flight fetch's own setSettings() call ran (or on next reload), with
  // no error surfaced. This is the root cause behind category template
  // picks silently reverting to a stale value (see PrintRenderer.tsx
  // categoryTemplates lookup).
  //
  // Replaced with two one-shot refs so we skip saving ONLY the two
  // load-driven setSettings() calls (initial mount from localStorage, and
  // the fetch resolving) — every other settings change, including ones
  // that land before the fetch resolves, now saves immediately like any
  // other edit.
  // Identity of the settings object the provider mounted with. A boolean
  // "first run" flag is NOT safe here: React StrictMode (dev) runs the mount
  // effect twice with the same state, so the flag was already false on the
  // second run and a PUT of default/localStorage settings fired ~600ms after
  // every app load -- and could overwrite saved backend settings when the
  // GET was slower than the debounce. Comparing identity is idempotent.
  const seededSettings = useRef<PrintSettings | null>(null);
  const justHydrated = useRef(false);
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

    Promise.all([getPrintSettings(), fetchCompanyProfile()])
      .then(([response, companyProfile]) => {
        const settingsRecord = response.data.data;
        const savedSettings = settingsRecord?.regular_settings?.global_settings as
          | Record<string, unknown>
          | undefined;

        if (!mounted || !settingsRecord) return;

        // This setSettings() call is the fetch mirroring backend data
        // into state — not a user edit. Mark it so the save effect below
        // skips echoing it straight back to the backend.
        justHydrated.current = true;

        setSettings((prev) => ({
          ...prev,
          ...(savedSettings || {}),
          // thermalShowBarcode -> thermalShowPaymode compatibility: older
          // saved data only has thermalShowBarcode. If the new field was
          // never saved for this tenant yet, fall back to the old one so
          // existing tenants don't silently lose their setting. Once this
          // tenant saves again, thermalShowPaymode is written directly and
          // this fallback stops mattering for them.
          thermalShowPaymode:
            (savedSettings?.thermalShowPaymode as boolean | undefined) ??
            (savedSettings?.thermalShowBarcode as boolean | undefined) ??
            prev.thermalShowPaymode,
          // Canonical source for print mode is the backend's top-level
          // print_mode column, matching selectedTemplate/designerSettings
          // below. Previously this field was only ever set via the
          // `...savedSettings` spread above (i.e. the nested
          // global_settings.printMode duplicate) and never consulted
          // settingsRecord.print_mode at all — harmless while every save
          // wrote both in lockstep, but wrong if they ever diverge (a
          // migration, a direct DB edit, another integration writing only
          // the top-level column). Nested value kept as a fallback for
          // pre-existing rows saved before this fix.
          printMode:
            (settingsRecord.print_mode as PrintMode | undefined) ??
            (savedSettings?.printMode as PrintMode | undefined) ??
            prev.printMode,
          selectedTemplate:
            (settingsRecord.selected_template as SelectedPrintTemplate) ??
            (savedSettings?.selectedTemplate as SelectedPrintTemplate | undefined) ??
            prev.selectedTemplate,
          // Legacy interpretation only (in memory): a thermal / dot-matrix
          // pick that still lives in the shared selectedTemplate column is
          // mirrored into its own slot. Nothing is written back on load.
          modeTemplates: deriveModeTemplates(
            savedSettings?.modeTemplates ?? prev.modeTemplates,
            (settingsRecord.selected_template as SelectedPrintTemplate) ??
              (savedSettings?.selectedTemplate as SelectedPrintTemplate | undefined) ??
              prev.selectedTemplate,
          ),
          designerSettings:
            (settingsRecord.designer_settings as Partial<DesignerSettings> | null) ??
            (savedSettings?.designerSettings as Partial<DesignerSettings> | undefined) ??
            prev.designerSettings,
          barcodeSettings: normalizeBarcodeSettings(
            ((settingsRecord.barcode_settings as Record<string, unknown> | null)
              ?.barcode_panel as Partial<BarcodeDesignerSettings> | undefined) ??
              (savedSettings?.barcodeSettings as
                | Partial<BarcodeDesignerSettings>
                | undefined),
            companyProfile.currencySymbol,
          ),
        }));
      })
      .catch(() => {
        // Local storage remains the offline/dev fallback.
      })
      .finally(() => {
        setSaveStatus("idle");
      });

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    localStorage.setItem("printSettings", JSON.stringify(settings));

    // Skip the save that fires purely from this component mounting (settings
    // state seeded from localStorage/defaults — nothing changed yet).
    if (seededSettings.current === null) {
      seededSettings.current = settings;
    }
    if (settings === seededSettings.current) {
      return;
    }

    // Skip the save that fires from the getPrintSettings() fetch resolving
    // — that's backend data flowing INTO state, not a user edit; saving it
    // right back is at best a no-op network round trip, and at worst races
    // the PUT below and clobbers it with slightly-stale data.
    if (justHydrated.current) {
      justHydrated.current = false;
      return;
    }

    // Everything else — template picks, toggles, designer drags — is a
    // real user edit and saves regardless of whether the initial fetch has
    // resolved yet. Previously these were dropped if made before hydration
    // finished; see the comment on the refs above.
    setSaveStatus("saving");
    window.clearTimeout(saveDebounceTimer.current);
    window.clearTimeout(saveStatusTimer.current);

    saveDebounceTimer.current = window.setTimeout(() => {
      // printMode is now canonically the top-level print_mode field above —
      // strip it out of the global_settings blob instead of dumping the
      // whole settings object in as-is, so there's exactly one persisted
      // copy going forward (see the hydration comment above for why the
      // duplicate was a problem). Every other field (thermal display
      // settings, categoryTemplates, etc.) still goes into global_settings
      // unchanged.
      const { printMode: _printModeCanonicalOnly, ...globalSettingsPayload } =
        settings;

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
          global_settings: globalSettingsPayload as unknown as Record<
            string,
            unknown
          >,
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
