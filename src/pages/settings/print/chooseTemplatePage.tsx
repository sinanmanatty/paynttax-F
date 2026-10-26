import { useEffect, useState } from "react";
import type { ReactNode, SyntheticEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  FileText,
  Pencil,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react";
import hotToast from "react-hot-toast";

import Layout from "../../../components/layout/Layout";
import DeleteConfirmPopup from "../../../components/common/DeleteConfirmPopup";
import { useLanguage } from "../../../i18n";
import ClassicTemplate from "../../../components/print/templates/invoice/ClassicTemplate";
import ModernTemplate from "../../../components/print/templates/invoice/ModernTemplate";
import CompactTemplate from "../../../components/print/templates/invoice/CompactTemplate";
import ThermalTemplate from "../../../components/print/templates/thermal/ThermalTemplate";
import { invoiceData } from "../../../components/print/templates/invoice/invoiceTemplateData";
import {
  BUILT_IN_TEMPLATE_NAMES,
  resolveRegularTemplate,
} from "../../../utils/printTemplateResolution";
import DesignerCanvas from "../../../components/print/templateDesigner/DesignerCanvas";
import type { DesignerSettings } from "../../../components/print/templateDesigner/designerTypes";
import { normalizeDesignerSettings } from "../../../components/print/templateDesigner/templateDesignerConfig";
import {
  usePrintSettings,
  type InvoiceTemplate,
} from "../../../context/PrintSettingsContext";
import {
  deletePrintTemplate,
  getPrintSettings,
  getPrintTemplates,
  savePrintSettings,
  setDefaultPrintTemplate,
  updatePrintTemplate,
  type PrintTemplateRecord,
} from "../../../services/printSettingsService";

const categories = [
  { key: "Invoice", label: "Sales" },
  { key: "Purchase", label: "Purchase" },
  { key: "Quotation", label: "Quotation" },
  { key: "Sale Return", label: "Sale Return" },
  { key: "Purchase Return", label: "Purchase Return" },
  { key: "Sale Order", label: "Sale Order" },
  { key: "Purchase Order", label: "Purchase Order" },
  { key: "Delivery Note", label: "Delivery Note" },
  { key: "Proforma Invoice", label: "Proforma Invoice" },
  { key: "Service", label: "Service" },
];

// Map saved category keys to API print_type values.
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
  Service: "service_invoice",
};

const bankDetailsPreviewData = {
  bankName: "HDFC Bank",
  accountName: "PAYNTTAX",
  accountNumber: "1234567890",
  iban: "IN00HDFC0001234567890",
  swift: "HDFCINBB",
  branch: "Main Branch",
};

const invoiceDataWithBankDetails = {
  ...invoiceData,
  bankDetails: bankDetailsPreviewData,
};

const templates: {
  id: InvoiceTemplate;
  name: string;
  component: ReactNode;
}[] = [
  {
    id: "classic",
    name: BUILT_IN_TEMPLATE_NAMES.classic,
    component: <ClassicTemplate {...invoiceData} />,
  },
  {
    id: "modern",
    name: BUILT_IN_TEMPLATE_NAMES.modern,
    component: <ModernTemplate {...invoiceData} />,
  },
  {
    id: "compact",
    name: BUILT_IN_TEMPLATE_NAMES.compact,
    component: <CompactTemplate {...invoiceData} />,
  },
  {
    id: "thermal",
    name: BUILT_IN_TEMPLATE_NAMES.thermal,
    component: <ThermalTemplate {...invoiceData} />,
  },
  {
    id: "classic_bank_details",
    name: BUILT_IN_TEMPLATE_NAMES.classic_bank_details,
    component: <ClassicTemplate {...invoiceDataWithBankDetails} />,
  },
  {
    id: "modern_bank_details",
    name: BUILT_IN_TEMPLATE_NAMES.modern_bank_details,
    component: <ModernTemplate {...invoiceDataWithBankDetails} />,
  },
  {
    id: "compact_bank_details",
    name: BUILT_IN_TEMPLATE_NAMES.compact_bank_details,
    component: <CompactTemplate {...invoiceDataWithBankDetails} />,
  },
];

export default function ChooseTemplatePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { t, isRTL } = useLanguage();
  const { settings, updateSetting } = usePrintSettings();
  const [customTemplates, setCustomTemplates] = useState<PrintTemplateRecord[]>(
    [],
  );
  const [selectedCustomTemplateId, setSelectedCustomTemplateId] = useState<
    number | null
  >(null);
  const [deleteTarget, setDeleteTarget] = useState<PrintTemplateRecord | null>(
    null,
  );
  const [activeCategory, setActiveCategory] = useState("Invoice");

  const showSavedMessage = (message: string) => {
    hotToast.success(t(message), { id: `print-template-${message}` });
  };

  const showErrorMessage = (message: string) => {
    hotToast.error(t(message), { id: `print-template-${message}` });
  };

  useEffect(() => {
    // Switching the Sales/Purchase (etc.) tab used to clear customTemplates
    // and selectedCustomTemplateId to empty/null BEFORE the new category's
    // data came back, so the whole template grid blanked out for a beat on
    // every click — visually indistinguishable from a page reload. Instead:
    // keep showing the previous category's data until the new category's
    // fetch actually resolves, and use a staleness guard so a fast
    // double-click (still-in-flight request from the previous tab landing
    // after the new one) can't clobber the correct state.
    let cancelled = false;
    const printType = CATEGORY_TO_PRINT_TYPE[activeCategory] ?? "sales_invoice";

    getPrintTemplates({
      print_type: printType,
      print_mode: "regular",
    })
      .then((response) => {
        if (cancelled) return;
        setCustomTemplates(response.data.data);

        const defaultTemplate = response.data.data.find(
          (template) => template.is_default,
        );
        setSelectedCustomTemplateId(
          defaultTemplate ? defaultTemplate.id : null,
        );
      })
      .catch(() => {
        if (cancelled) return;
        setCustomTemplates([]);
        setSelectedCustomTemplateId(null);
      });

    getPrintSettings()
      .then((response) => {
        if (cancelled) return;
        const selectedTemplate = response.data.data?.selected_template;

        if (!selectedTemplate?.startsWith("custom:")) return;

        const templateId = Number(selectedTemplate.replace("custom:", ""));

        if (Number.isFinite(templateId)) {
          setSelectedCustomTemplateId(templateId);
        }
      })
      .catch(() => {
        // Template selection remains usable with local settings.
      });

    return () => {
      cancelled = true;
    };
  }, [activeCategory]);

  useEffect(() => {
    const message = (location.state as { toast?: string } | null)?.toast;

    if (!message) return;

    hotToast.success(message, { id: "print-template-page-toast" });
    window.history.replaceState({}, document.title);
  }, [location.state]);

  const handleSaveAndUpdate = () => {
    navigate("/settings/print", {
      state: { toast: "Print settings updated" },
    });
  };

  const handleDesignTemplate = () => {
    localStorage.removeItem("regularTemplateDesigner");
    navigate(
      `/settings/print/template-designer?category=${encodeURIComponent(
        activeCategory,
      )}`,
    );
  };

  const handleClearCategoryTemplate = (category: string, e: SyntheticEvent) => {
    e.stopPropagation();
    // Explicit `null`, not `delete` — the backend's _deep_merge only ever
    // adds/overwrites keys from a partial payload, it can't tell "key
    // omitted" apart from "key not included in this particular save". Only
    // an explicit null tombstone travels as a real deletion signal (see
    // printSettingsRepository.py). Sending `delete updated[category]` here
    // would silently resurrect the old selection on the next save merge.
    const updated: typeof settings.categoryTemplates = {
      ...settings.categoryTemplates,
      [category]: null,
    };
    updateSetting("categoryTemplates", updated);
    if (category === "Invoice") {
      updateSetting("invoiceTemplate", "classic");
    }
    updateSetting("selectedTemplate", null);
    updateSetting("designerSettings", null);
    savePrintSettings({
      print_mode: "regular",
      selected_template: null,
      designer_settings: null,
    })
      .then(() => showSavedMessage("Template selection removed"))
      .catch(() => showErrorMessage("Failed to remove template selection"));
  };

  const handleBuiltInTemplateSelect = (templateId: InvoiceTemplate) => {
    // A custom template previously marked is_default (server-side, via
    // setDefaultPrintTemplate below) for THIS category's print_type is never
    // told to give that flag up when the user switches to a built-in
    // template instead — nothing here used to call the API for that. The
    // category's actual resolution (settings.categoryTemplates, read by
    // PrintRenderer) updates correctly either way, but this page's own
    // separate getPrintTemplates()/is_default lookup on mount re-derives
    // selectedCustomTemplateId from that stale server flag, so after a
    // refresh the old custom card shows "Selected" again even though prints
    // already use the new built-in template. Clear it server-side too.
    if (selectedCustomTemplateId !== null) {
      updatePrintTemplate(selectedCustomTemplateId, {
        is_default: false,
      }).catch(() => {
        // Best-effort — the local UI state below is still correct for this
        // session; only a refresh would show the stale flag again.
      });
    }
    setSelectedCustomTemplateId(null);

    // Save per-category. `selectedTemplate`/`designerSettings` (and the
    // backend's single selected_template column) are legacy global fields
    // with no print_type of their own — writing them from every category's
    // pick used to leak whatever was chosen for e.g. "Sale Return" into the
    // resolvedTemplate fallback chain for "Invoice" prints. Scoped to the
    // "Invoice" category only, which is the one thing that still legitimately
    // reads them as a global default (settings.invoiceTemplate consumers).
    const updatedCategoryTemplates = {
      ...settings.categoryTemplates,
      [activeCategory]: templateId,
    };
    updateSetting("categoryTemplates", updatedCategoryTemplates);
    if (activeCategory === "Invoice") {
      updateSetting("selectedTemplate", templateId);
      updateSetting("designerSettings", null);
      updateSetting("invoiceTemplate", templateId);

      savePrintSettings({
        print_mode: "regular",
        selected_template: templateId,
      }).catch(() => showErrorMessage("Failed to save template selection"));
    }
  };

  const handleCustomTemplateSelect = (template: PrintTemplateRecord) => {
    setSelectedCustomTemplateId(template.id);
    const customTemplateKey = `custom:${template.id}` as const;
    const updatedCategoryTemplates = {
      ...settings.categoryTemplates,
      [activeCategory]: customTemplateKey,
    };
    updateSetting("categoryTemplates", updatedCategoryTemplates);

    setDefaultPrintTemplate(template.id).catch(() => {
      // The visible selection should still respond immediately.
    });

    if (activeCategory === "Invoice") {
      updateSetting("invoiceTemplate", "classic");
      updateSetting("selectedTemplate", customTemplateKey);
      updateSetting(
        "designerSettings",
        template.settings as Partial<DesignerSettings>,
      );

      savePrintSettings({
        print_mode: "regular",
        selected_template: `custom:${template.id}`,
        designer_settings: template.settings,
      }).catch(() => showErrorMessage("Failed to save template selection"));
    }
  };

  const handleCustomTemplateEdit = (templateId: number) => {
    navigate(`/settings/print/template-designer?templateId=${templateId}`);
  };

  const handleCustomTemplateDelete = (template: PrintTemplateRecord) => {
    setDeleteTarget(template);
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    const template = deleteTarget;
    setDeleteTarget(null);

    deletePrintTemplate(template.id)
      .then(() => {
        setCustomTemplates((current) =>
          current.filter((item) => item.id !== template.id),
        );

        if (selectedCustomTemplateId === template.id) {
          setSelectedCustomTemplateId(null);
        }

        // Backend already stripped every dangling `custom:<id>` reference
        // to this template from categoryTemplates/selectedTemplate across
        // ALL categories/settings rows (see
        // printSettingsRepository._clear_deleted_template_references) the
        // moment the delete committed. But this page's own in-memory
        // `settings` (from PrintSettingsContext) still holds the pre-delete
        // value until the next full hydration/reload. Left alone, the very
        // next unrelated updateSetting() call anywhere in the app would
        // autosave that stale in-memory categoryTemplates straight back
        // over the backend's own cleanup, resurrecting the just-deleted
        // custom:<id> reference. Mirror the backend's cleanup into local
        // state right away so that can't happen — fall back to `null`,
        // which PrintRenderer's resolvedTemplate already treats as "use
        // classic" for every category.
        const deletedKey = `custom:${template.id}` as const;
        const hasDanglingRef = Object.values(
          settings.categoryTemplates,
        ).includes(deletedKey);

        if (hasDanglingRef) {
          const cleanedCategoryTemplates = Object.fromEntries(
            Object.entries(settings.categoryTemplates).map(([cat, value]) =>
              value === deletedKey ? [cat, null] : [cat, value],
            ),
          );
          updateSetting("categoryTemplates", cleanedCategoryTemplates);
        }

        if (settings.selectedTemplate === deletedKey) {
          updateSetting("selectedTemplate", null);
          updateSetting("designerSettings", null);
          updateSetting("invoiceTemplate", "classic");
        }

        showSavedMessage("Template deleted");
      })
      .catch(() => {
        showErrorMessage("Delete failed");
      });
  };

  const activeCategoryDetails =
    categories.find((category) => category.key === activeCategory) ??
    categories[0];
  const templateCount = templates.length + customTemplates.length;

  return (
    <Layout>
      <div className="min-h-screen bg-[#f4f7fb] px-3 py-4 text-slate-800 sm:px-5 lg:px-6">
        <main className="mx-auto w-full max-w-[1440px] overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
          <header className="flex flex-col gap-4 border-b border-slate-200 px-5 py-5 sm:flex-row sm:items-center sm:justify-between lg:px-7">
            <div>
              <button
                type="button"
                onClick={() => navigate("/settings/print")}
                className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 transition hover:text-[#0072bc]"
              >
                <ArrowLeft size={14} aria-hidden="true" />
                {t("Print Settings")}
              </button>
              <h1 className="text-2xl font-bold text-[#061b44]">
                {t("Invoice Templates")}
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                {t("Choose the default design for each document type")}
              </p>
            </div>

            <button
              type="button"
              onClick={handleDesignTemplate}
              className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-md bg-[#0072bc] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#005f9e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0072bc] focus-visible:ring-offset-2"
            >
              <Plus size={17} aria-hidden="true" />
              {t("Design New Template")}
            </button>
          </header>

          <div className="border-b border-slate-200 px-4 py-3 lg:hidden">
            <label
              htmlFor="template-document-type"
              className="mb-1.5 block text-xs font-bold uppercase text-slate-500"
            >
              {t("Document Type")}
            </label>
            <select
              id="template-document-type"
              value={activeCategory}
              onChange={(event) => setActiveCategory(event.target.value)}
              className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 outline-none transition focus:border-[#0072bc] focus:ring-2 focus:ring-[#0072bc]/15"
            >
              {categories.map((category) => (
                <option key={category.key} value={category.key}>
                  {t(category.label)}
                </option>
              ))}
            </select>
          </div>

          <div className="grid min-h-[calc(100vh-260px)] lg:grid-cols-[220px_minmax(0,1fr)]">
            <aside className="hidden border-r border-slate-200 bg-slate-50/70 p-3 lg:block">
              <p className="px-3 pb-2 pt-1 text-[11px] font-bold uppercase text-slate-500">
                {t("Document Types")}
              </p>
              <nav aria-label={t("Document Types")} className="space-y-1">
                {categories.map((category) => {
                  const isActive = category.key === activeCategory;
                  const catTemplate =
                    settings.categoryTemplates?.[category.key];

                  return (
                    <div
                      key={category.key}
                      className={`group flex min-h-11 items-center rounded-md transition ${
                        isActive
                          ? "bg-[#eaf5fc] shadow-[inset_3px_0_0_#0072bc]"
                          : "hover:bg-white"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setActiveCategory(category.key)}
                        className={`flex min-w-0 flex-1 items-center gap-2.5 px-3 py-2 text-left text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0072bc] ${
                          isActive ? "text-[#0072bc]" : "text-slate-700"
                        }`}
                      >
                        <FileText
                          size={16}
                          className="shrink-0"
                          aria-hidden="true"
                        />
                        <span className="truncate">{t(category.label)}</span>
                      </button>

                      {catTemplate && (
                        <div className="mr-1 flex shrink-0 items-center">
                          <Check
                            size={15}
                            className="text-[#0072bc]"
                            aria-label={t("Selected")}
                          />
                          <button
                            type="button"
                            onClick={(event) =>
                              handleClearCategoryTemplate(category.key, event)
                            }
                            title={t("Clear template selection")}
                            aria-label={`${t("Clear template selection")}: ${t(category.label)}`}
                            className="ml-1 hidden h-7 w-7 items-center justify-center rounded-md text-slate-400 transition hover:bg-red-50 hover:text-red-600 focus:flex focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 group-hover:flex"
                          >
                            <X size={14} aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </nav>
            </aside>

            <section className="min-w-0 px-4 py-5 sm:px-5 lg:px-7">
              <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-[#061b44]">
                    {t(activeCategoryDetails.label)} {t("Templates")}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {t("Choose the template used for document type", {
                      type: t(activeCategoryDetails.label),
                    })}
                  </p>
                </div>
                <span className="text-xs font-semibold text-slate-500">
                  {templateCount} {t("templates")}
                </span>
              </div>

              <div
                className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-4"
                dir="ltr"
              >
                {templates.map((template) => {
                  // Same resolver PrintRenderer prints with, so the badge
                  // always shows the template that will really be used
                  // (including the built-in Classic fallback).
                  const effectiveTemplate = resolveRegularTemplate(
                    settings,
                    activeCategory,
                  ).template;
                  const selected =
                    selectedCustomTemplateId === null &&
                    effectiveTemplate === template.id;

                  return (
                    <button
                      key={template.id}
                      type="button"
                      onClick={() => handleBuiltInTemplateSelect(template.id)}
                      aria-pressed={selected}
                      className={`group relative mx-auto w-full max-w-[260px] overflow-hidden rounded-md border text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0072bc] focus-visible:ring-offset-2 ${
                        selected
                          ? "border-[#0072bc] bg-[#f5fbff] ring-1 ring-[#0072bc]"
                          : "border-slate-200 bg-white hover:border-slate-300"
                      }`}
                    >
                      {selected && (
                        <span className="absolute left-2.5 top-2.5 z-10 inline-flex items-center gap-1 rounded bg-[#0072bc] px-2 py-1 text-[11px] font-bold text-white shadow-sm">
                          <Check size={12} strokeWidth={3} aria-hidden="true" />
                          {t("Selected")}
                        </span>
                      )}

                      <div className="flex h-[286px] items-start justify-center overflow-hidden border-b border-slate-200 bg-slate-100 p-3">
                        <div className="h-full w-[190px] overflow-hidden bg-white shadow-sm">
                          <div className="origin-top-left scale-[0.35]">
                            <div className="w-[540px]">
                              {template.component}
                            </div>
                          </div>
                        </div>
                      </div>

                      <div
                        className="flex min-h-[66px] items-center justify-between gap-3 px-3.5 py-3"
                        dir={isRTL ? "rtl" : "ltr"}
                      >
                        <h3 className="truncate text-sm font-bold text-slate-800">
                          {t(template.name)}
                        </h3>
                        <span className="shrink-0 rounded bg-slate-100 px-2 py-1 text-[10px] font-bold uppercase text-slate-500">
                          {t("Built-in")}
                        </span>
                      </div>
                    </button>
                  );
                })}

                {customTemplates.map((template) => {
                  const selected = selectedCustomTemplateId === template.id;
                  const designerSettings = normalizeDesignerSettings(
                    template.settings as Partial<DesignerSettings>,
                  );

                  return (
                    <article
                      key={`custom-${template.id}`}
                      className={`group relative mx-auto w-full max-w-[260px] overflow-hidden rounded-md border text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${
                        selected
                          ? "border-[#0072bc] bg-[#f5fbff] ring-1 ring-[#0072bc]"
                          : "border-slate-200 bg-white hover:border-slate-300"
                      }`}
                    >
                      {selected && (
                        <span className="absolute left-2.5 top-2.5 z-10 inline-flex items-center gap-1 rounded bg-[#0072bc] px-2 py-1 text-[11px] font-bold text-white shadow-sm">
                          <Check size={12} strokeWidth={3} aria-hidden="true" />
                          {t("Selected")}
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => handleCustomTemplateSelect(template)}
                        aria-pressed={selected}
                        aria-label={`${t("Select template")}: ${template.template_name}`}
                        className="block w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0072bc]"
                      >
                        <div className="flex h-[286px] items-start justify-center overflow-hidden border-b border-slate-200 bg-slate-100 p-3">
                          <div className="h-full w-[190px] overflow-hidden bg-white shadow-sm">
                            <div className="origin-top-left scale-[0.19]">
                              <div className="w-[840px]">
                                <DesignerCanvas
                                  settings={designerSettings}
                                  preview
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      </button>

                      <div
                        className="flex min-h-[66px] items-center gap-2 px-3.5 py-2.5"
                        dir={isRTL ? "rtl" : "ltr"}
                      >
                        <button
                          type="button"
                          onClick={() => handleCustomTemplateSelect(template)}
                          className="min-w-0 flex-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0072bc]"
                        >
                          <h3 className="truncate text-sm font-bold text-slate-800">
                            {template.template_name}
                          </h3>
                          <span className="mt-1 inline-block rounded bg-indigo-50 px-2 py-0.5 text-[10px] font-bold uppercase text-indigo-700">
                            {t("Custom")}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleCustomTemplateEdit(template.id)}
                          title={t("Edit")}
                          aria-label={`${t("Edit template")}: ${template.template_name}`}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-500 transition hover:bg-sky-50 hover:text-[#0072bc] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0072bc]"
                        >
                          <Pencil size={15} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCustomTemplateDelete(template)}
                          title={t("Delete")}
                          aria-label={`${t("Delete template")}: ${template.template_name}`}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-500 transition hover:bg-red-50 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
                        >
                          <Trash2 size={15} aria-hidden="true" />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          </div>

          <footer className="sticky bottom-0 z-30 flex items-center justify-between gap-3 border-t border-slate-200 bg-white/95 px-4 py-3 shadow-[0_-8px_24px_rgba(15,23,42,0.08)] backdrop-blur sm:px-6">
            <span className="hidden text-xs text-slate-500 sm:block">
              {t("Template choices apply to each document type")}
            </span>
            <div className="ml-auto flex items-center gap-2">
              <button
                type="button"
                onClick={() => navigate("/settings/print")}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
              >
                <ArrowLeft size={16} aria-hidden="true" />
                {t("Back")}
              </button>
              <button
                type="button"
                onClick={handleSaveAndUpdate}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-[#0072bc] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#005f9e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0072bc] focus-visible:ring-offset-2"
              >
                <Save size={16} aria-hidden="true" />
                {t("Save Changes")}
              </button>
            </div>
          </footer>
        </main>
      </div>

      <DeleteConfirmPopup
        open={!!deleteTarget}
        title={t("Delete Template")}
        message={t("Delete template confirmation", {
          name: deleteTarget?.template_name || "",
        })}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </Layout>
  );
}
