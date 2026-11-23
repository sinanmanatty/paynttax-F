import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import hotToast from "react-hot-toast";
import { LayoutList, Minus, Plus, Scan, SlidersHorizontal, X } from "lucide-react";

import DesignerToolbar from "./DesignerToolbar";
import DesignerSidebar from "./DesignerSidebar";
import DynamicSettingsPanel from "./DynamicSettingsPanel";
import DesignerCanvas from "./DesignerCanvas";

import type { DesignerSection, DesignerSettings } from "./designerTypes";
import {
  applyPresetToDesignerSettings,
  defaultDesignerSettings,
  normalizeDesignerSettings,
  templateDesignerSections,
} from "./templateDesignerConfig";
import {
  createPrintTemplate,
  getPrintTemplate,
  savePrintSettings,
  type PrintTemplateRecord,
  updatePrintTemplate,
} from "../../../services/printSettingsService";
import {
  usePrintSettings,
  type SelectedPrintTemplate,
} from "../../../context/PrintSettingsContext";
import { useLanguage } from "../../../i18n";

const STORAGE_KEY = "regularTemplateDesigner";
const CATEGORY_TO_PRINT_TYPE: Record<string, string> = {
  Invoice: "sales_invoice",
  Purchase: "purchase_invoice",
  Quotation: "quotation",
  "Sale Return": "sales_return",
  "Purchase Return": "purchase_return",
  "Sale Order": "sales_order",
  "Purchase Order": "purchase_order",
  "Delivery Note": "delivery_note",
  "Proforma Invoice": "proforma_invoice",
};

// Display-only labels for the toolbar's category chip — same categories
// chooseTemplatePage.tsx uses ("Invoice" reads as "Sales" everywhere else
// in the product), nothing to do with CATEGORY_TO_PRINT_TYPE's API mapping.
const CATEGORY_DISPLAY_LABEL: Record<string, string> = {
  Invoice: "Sales",
};

// Short subtitle shown under each inspector section's heading. Presentation
// copy only — does not affect config.groups/fields or DynamicSettingsPanel
// routing.
const SECTION_DESCRIPTIONS: Record<DesignerSection, string> = {
  general: "Template name and page size",
  document: "Design preset, company, customer and document fields",
  lineItems: "Configure columns and layout",
  payment: "Totals, bank details and payment styling",
  footer: "Configure footer appearance",
};

const ZOOM_MIN = 0.4;
const ZOOM_MAX = 1.5;
const ZOOM_STEP = 0.1;

function resolvePrintType(category: string | null) {
  return (category && CATEGORY_TO_PRINT_TYPE[category]) || "sales_invoice";
}

function resolveCategory(category: string | null, printType: string) {
  if (category && CATEGORY_TO_PRINT_TYPE[category]) return category;

  return (
    Object.entries(CATEGORY_TO_PRINT_TYPE).find(
      ([, value]) => value === printType,
    )?.[0] || "Invoice"
  );
}

export default function TemplateDesigner() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { t } = useLanguage();
  const {
    settings: printSettings,
    updateSetting: updatePrintSetting,
    settingsReady: printSettingsReady,
    tenantKey: printTenantKey,
    retrySettingsLoad,
    saveStatus: printSaveStatus,
  } = usePrintSettings();
  // handleSave PUTs the full global_settings blob itself, after awaiting the
  // template create/update. Read the print settings at that moment, not
  // from the click-time closure, and only if they are still the loaded
  // settings of the tenant that clicked Save.
  const printSettingsGate = useRef({
    ready: printSettingsReady,
    tenant: printTenantKey,
    settings: printSettings,
  });
  useEffect(() => {
    printSettingsGate.current = {
      ready: printSettingsReady,
      tenant: printTenantKey,
      settings: printSettings,
    };
  }, [printSettingsReady, printTenantKey, printSettings]);
  const hydrated = useRef(false);
  const templateIdParam = searchParams.get("templateId");
  const categoryParam = searchParams.get("category");
  const editingTemplateId = templateIdParam ? Number(templateIdParam) : null;

  const [activeSection, setActiveSection] =
    useState<DesignerSection>("general");

  // Editor-only zoom. Purely a CSS `zoom` on the canvas wrapper so more of
  // the page fits on screen at once — never touches settings.paperSize,
  // pageSettings, or anything that reaches the saved template/output CSS.
  const [zoom, setZoom] = useState(0.75);
  const canvasScrollRef = useRef<HTMLDivElement>(null);
  const canvasWrapRef = useRef<HTMLDivElement>(null);

  const zoomOut = () =>
    setZoom((z) => Math.max(ZOOM_MIN, Math.round((z - ZOOM_STEP) * 100) / 100));
  const zoomIn = () =>
    setZoom((z) => Math.min(ZOOM_MAX, Math.round((z + ZOOM_STEP) * 100) / 100));
  // Below `lg` the fixed 3-pane grid would overflow, so the section
  // navigator and property inspector become slide-over drawers opened from
  // a small bottom bar — the desktop 3-pane layout itself is unchanged.
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);

  const zoomFit = () => {
    const scrollEl = canvasScrollRef.current;
    const wrapEl = canvasWrapRef.current;
    if (!scrollEl || !wrapEl) return;

    const naturalWidth = wrapEl.scrollWidth / zoom;
    if (!naturalWidth) return;

    const available = scrollEl.clientWidth - 32;
    const next = Math.min(
      ZOOM_MAX,
      Math.max(ZOOM_MIN, Math.round((available / naturalWidth) * 100) / 100),
    );
    setZoom(next);
  };

  // Phones and tablets: open with the page fitted to the screen width instead
  // of the desktop 75% default, which is wider than the viewport there.
  useEffect(() => {
    if (window.innerWidth >= 1024) return;
    const id = window.setTimeout(zoomFit, 0);
    return () => window.clearTimeout(id);
    // Run once on open; later zoom changes are the user's.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [settings, setSettings] = useState<DesignerSettings>(
    defaultDesignerSettings,
  );
  const [saveStatus, setSaveStatus] = useState<
    "idle" | "saving" | "saved" | "error"
  >("idle");
  // Reset is saved through PrintSettingsProvider (see handleReset). While
  // true, the toolbar shows the provider's save status for that save.
  const [showingResetSave, setShowingResetSave] = useState(false);
  const [loadedTemplate, setLoadedTemplate] =
    useState<PrintTemplateRecord | null>(null);

  const activeConfig = templateDesignerSections.find(
    (section) => section.key === activeSection,
  );

  useEffect(() => {
    if (editingTemplateId && Number.isFinite(editingTemplateId)) {
      hydrated.current = true;
      return;
    }

    const savedDraft = localStorage.getItem(STORAGE_KEY);

    if (savedDraft) {
      try {
        setSettings(
          normalizeDesignerSettings(
            JSON.parse(savedDraft) as Partial<DesignerSettings>,
          ),
        );
      } catch {
        localStorage.removeItem(STORAGE_KEY);
      }
    }

    hydrated.current = true;
  }, [editingTemplateId]);

  useEffect(() => {
    if (!hydrated.current) return;
    if (editingTemplateId && Number.isFinite(editingTemplateId)) return;

    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  }, [editingTemplateId, settings]);

  useEffect(() => {
    if (!editingTemplateId || !Number.isFinite(editingTemplateId)) return;

    setSaveStatus("saving");

    getPrintTemplate(editingTemplateId)
      .then((response) => {
        setLoadedTemplate(response.data.data);
        setSettings(
          normalizeDesignerSettings(
            response.data.data.settings as Partial<DesignerSettings>,
          ),
        );
        setSaveStatus("idle");
      })
      .catch(() => {
        setSaveStatus("error");
      });
  }, [editingTemplateId]);

  const updateSetting = <K extends keyof DesignerSettings>(
    key: K,
    value: DesignerSettings[K],
  ) => {
    setSettings((prev) => {
      if (key === "preset") {
        return applyPresetToDesignerSettings(
          prev,
          value as DesignerSettings["preset"],
        );
      }

      return {
        ...prev,
        [key]: value,
      };
    });
  };

  const handleSave = () => {
    setShowingResetSave(false);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));

    // The settings PUT below sends every global setting. Until the tenant's
    // settings have loaded (or after the load failed) they are only
    // cache/defaults, and the backend's merge would overwrite the saved
    // ones with them. Refuse; the design stays in the editor and draft.
    if (!printSettingsReady || !printTenantKey) {
      retrySettingsLoad();
      setSaveStatus("error");
      hotToast.error(
        t("Print settings are not loaded yet. Your design is kept; please try saving again."),
        { id: "template-designer-settings-not-loaded" },
      );
      return;
    }
    const savingTenant = printTenantKey;
    setSaveStatus("saving");

    const templatePayload = {
      template_name: settings.templateName || "Custom Template",
      print_type: loadedTemplate?.print_type || resolvePrintType(categoryParam),
      print_mode: loadedTemplate?.print_mode || "regular",
      selected_template: loadedTemplate?.selected_template || settings.preset,
      settings: settings as unknown as Record<string, unknown>,
      is_default: loadedTemplate?.is_default ?? false,
    };

    const saveTemplate =
      editingTemplateId && Number.isFinite(editingTemplateId)
        ? updatePrintTemplate(editingTemplateId, {
            ...templatePayload,
            note: "Updated from regular template designer",
          })
        : createPrintTemplate(templatePayload);

    saveTemplate
      .then((templateResponse) => {
        // Tenant changed (logout / other login) or settings reloading while
        // the template request was in flight: a PUT now would carry another
        // session's state or unloaded defaults. Stop before writing.
        const gate = printSettingsGate.current;
        if (!gate.ready || gate.tenant !== savingTenant) {
          throw new Error("Print settings changed tenant or are not loaded");
        }
        const currentPrintSettings = gate.settings;
        const templateId = templateResponse.data.data.id;
        const selectedTemplate = `custom:${templateId}` as SelectedPrintTemplate;
        const templateCategory = resolveCategory(
          categoryParam,
          templateResponse.data.data.print_type,
        );
        const categoryTemplates = {
          ...currentPrintSettings.categoryTemplates,
          [templateCategory]: selectedTemplate,
        };

        updatePrintSetting("categoryTemplates", categoryTemplates);
        updatePrintSetting("selectedTemplate", selectedTemplate);
        updatePrintSetting("designerSettings", settings);

        return savePrintSettings({
          print_mode: "regular",
          selected_template: selectedTemplate,
          designer_settings: settings as unknown as Record<string, unknown>,
          regular_settings: {
            global_settings: {
              ...currentPrintSettings,
              printMode: "regular",
              selectedTemplate,
              designerSettings: settings,
              categoryTemplates,
            } as unknown as Record<string, unknown>,
          },
        });
      })
      .then(() => {
        setSaveStatus("saved");
        localStorage.removeItem(STORAGE_KEY);
        setSettings(defaultDesignerSettings);
        navigate("/settings/print/templates", {
          state: {
            toast:
              editingTemplateId && Number.isFinite(editingTemplateId)
                ? "Template updated"
                : "Successfully saved",
          },
        });
      })
      .catch(() => {
        setSaveStatus("error");
      });
  };

  const handleReset = () => {
    localStorage.removeItem(STORAGE_KEY);
    setSettings(defaultDesignerSettings);
    setActiveSection("general");

    if (hydrated.current) {
      // Previously a direct PUT of { print_mode, designer_settings } that
      // left the provider's copy untouched, so its next autosave (or one
      // already pending) wrote the old designerSettings / printMode back.
      // Updating the provider instead keeps both sides in step: its
      // debounced save folds any pending autosave into one PUT carrying
      // the reset values, and it only saves once this tenant's settings
      // have loaded (held and replayed otherwise). A failed PUT leaves the
      // reset in the provider's state, so the next save retries it.
      updatePrintSetting("printMode", "regular");
      updatePrintSetting("designerSettings", defaultDesignerSettings);
      setShowingResetSave(true);
    }
  };

  const toolbarSaveStatus: typeof saveStatus = showingResetSave
    ? printSaveStatus === "saved" || printSaveStatus === "error" || printSaveStatus === "idle"
      ? printSaveStatus
      : "saving"
    : saveStatus;

  const categoryLabel =
    CATEGORY_DISPLAY_LABEL[resolveCategory(categoryParam, resolvePrintType(categoryParam))] ||
    resolveCategory(categoryParam, resolvePrintType(categoryParam));

  return (
    <div className="h-screen overflow-hidden bg-[#e9eef5]">
      <DesignerToolbar
        categoryLabel={categoryLabel}
        onReset={handleReset}
        onSave={handleSave}
        saveStatus={toolbarSaveStatus}
      />

      <div className="grid h-[calc(100vh-60px)] grid-cols-1 overflow-hidden lg:grid-cols-[212px_minmax(0,1fr)_336px]">
        <div className="hidden lg:contents">
          <DesignerSidebar
            activeSection={activeSection}
            onChange={setActiveSection}
          />
        </div>

        <main
          ref={canvasScrollRef}
          className="designer-scroll relative min-w-0 overflow-y-auto overflow-x-hidden bg-[#e4e9f1] px-4 py-6 pb-20 lg:pb-6"
        >
          <div
            ref={canvasWrapRef}
            style={{ zoom }}
            className="mx-auto w-fit"
          >
            <div className="rounded-sm border border-slate-200 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.08)]">
              <DesignerCanvas settings={settings} preview />
            </div>
          </div>

          <div className="sticky bottom-3 left-1/2 mt-4 flex w-fit -translate-x-1/2 items-center gap-1 rounded-full border border-gray-200 bg-white px-2 py-1.5 shadow-md">
            <button
              type="button"
              onClick={zoomOut}
              aria-label={t("Zoom out")}
              className="flex h-7 w-7 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100"
            >
              <Minus size={14} />
            </button>
            <span className="w-11 text-center text-[12px] font-semibold text-slate-600">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={zoomIn}
              aria-label={t("Zoom in")}
              className="flex h-7 w-7 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100"
            >
              <Plus size={14} />
            </button>
            <span className="mx-1 h-4 w-px bg-gray-200" />
            <button
              type="button"
              onClick={zoomFit}
              className="flex h-7 items-center gap-1 rounded-full px-2 text-[12px] font-semibold text-slate-500 transition hover:bg-slate-100"
            >
              <Scan size={13} />
              {t("Fit")}
            </button>
          </div>
        </main>

        <aside className="designer-scroll hidden min-w-0 flex-col overflow-y-auto border-l border-slate-200 bg-white lg:flex">
          {activeConfig && (
            <>
              <div className="border-b border-gray-100 px-4 py-3.5">
                <h2 className="text-[14px] font-bold text-slate-800">
                  {t(activeConfig.title)}
                </h2>
                <p className="mt-0.5 text-[12px] text-slate-400">
                  {t(SECTION_DESCRIPTIONS[activeSection])}
                </p>
              </div>

              <div className="flex-1 px-4 py-4">
                <DynamicSettingsPanel
                  config={activeConfig}
                  settings={settings}
                  updateSetting={updateSetting}
                />
              </div>
            </>
          )}
        </aside>
      </div>

      {/* Mobile / tablet (<lg): compact bottom bar opens Sections and
          Properties as slide-over drawers instead of showing three panes
          at once. */}
      <div className="fixed inset-x-0 bottom-0 z-20 flex items-center justify-center gap-2 border-t border-gray-200 bg-white px-4 py-2 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileNavOpen(true)}
          className="flex h-9 flex-1 max-w-[200px] items-center justify-center gap-1.5 rounded-lg border border-gray-200 text-[13px] font-semibold text-slate-600"
        >
          <LayoutList size={15} />
          {t("Sections")}
        </button>
        <button
          type="button"
          onClick={() => setMobileInspectorOpen(true)}
          className="flex h-9 flex-1 max-w-[200px] items-center justify-center gap-1.5 rounded-lg bg-[#0072bc] text-[13px] font-semibold text-white"
        >
          <SlidersHorizontal size={15} />
          {t("Properties")}
        </button>
      </div>

      {mobileNavOpen && (
        <div className="fixed inset-0 z-30 flex lg:hidden">
          <div
            className="flex-1 bg-black/30"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="designer-scroll flex w-[240px] flex-col overflow-y-auto bg-white shadow-xl">
            <div className="flex h-12 items-center justify-between border-b border-gray-100 px-3">
              <span className="text-[13px] font-bold text-slate-700">
                {t("Sections")}
              </span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label={t("Close")}
                className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100"
              >
                <X size={16} />
              </button>
            </div>
            <DesignerSidebar
              activeSection={activeSection}
              onChange={(section) => {
                setActiveSection(section);
                setMobileNavOpen(false);
              }}
            />
          </div>
        </div>
      )}

      {mobileInspectorOpen && (
        <div className="fixed inset-0 z-30 flex justify-end lg:hidden">
          <div
            className="flex-1 bg-black/30"
            onClick={() => setMobileInspectorOpen(false)}
          />
          <div className="designer-scroll flex w-[90%] max-w-[380px] flex-col overflow-y-auto bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3.5">
              <div>
                {activeConfig && (
                  <>
                    <h2 className="text-[14px] font-bold text-slate-800">
                      {t(activeConfig.title)}
                    </h2>
                    <p className="mt-0.5 text-[12px] text-slate-400">
                      {t(SECTION_DESCRIPTIONS[activeSection])}
                    </p>
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={() => setMobileInspectorOpen(false)}
                aria-label={t("Close")}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100"
              >
                <X size={16} />
              </button>
            </div>
            <div className="flex-1 px-4 py-4">
              {activeConfig && (
                <DynamicSettingsPanel
                  config={activeConfig}
                  settings={settings}
                  updateSetting={updateSetting}
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
