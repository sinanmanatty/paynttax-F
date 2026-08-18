import { useEffect, useState } from "react";
import type { ReactNode, SyntheticEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Check, Pencil, Trash2, X } from "lucide-react";
import hotToast from "react-hot-toast";

import Layout from "../../../components/layout/Layout";
import DeleteConfirmPopup from "../../../components/common/DeleteConfirmPopup";
import { useLanguage } from "../../../i18n";
import ClassicTemplate from "../../../components/print/templates/invoice/ClassicTemplate";
import ModernTemplate from "../../../components/print/templates/invoice/ModernTemplate";
import CompactTemplate from "../../../components/print/templates/invoice/CompactTemplate";
import ThermalTemplate from "../../../components/print/templates/thermal/ThermalTemplate";
import { invoiceData } from "../../../components/print/templates/invoice/invoiceTemplateData";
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
  Invoice:          "sales_invoice",
  Purchase:         "purchase_invoice",
  Quotation:        "quotation",
  "Sale Return":    "sales_return",
  "Purchase Return":"purchase_return",
  "Sale Order":     "sales_order",
  "Purchase Order": "purchase_order",
  "Delivery Note":  "delivery_note",
  "Proforma Invoice": "proforma_invoice",
  Service:          "service_invoice",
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
    name: "Template 1",
    component: <ClassicTemplate {...invoiceData} />,
  },
  {
    id: "modern",
    name: "Template 2",
    component: <ModernTemplate {...invoiceData} />,
  },
  {
    id: "compact",
    name: "Template 3",
    component: <CompactTemplate {...invoiceData} />,
  },
  {
    id: "thermal",
    name: "Template 4",
    component: <ThermalTemplate {...invoiceData} />,
  },
  {
    id: "classic_bank_details",
    name: "Template 5",
    component: <ClassicTemplate {...invoiceDataWithBankDetails} />,
  },
  {
    id: "modern_bank_details",
    name: "Template 6",
    component: <ModernTemplate {...invoiceDataWithBankDetails} />,
  },
  {
    id: "compact_bank_details",
    name: "Template 7",
    component: <CompactTemplate {...invoiceDataWithBankDetails} />,
  },
];

export default function ChooseTemplatePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { t, isRTL } = useLanguage();
  const { settings, updateSetting } = usePrintSettings();
  const [customTemplates, setCustomTemplates] = useState<PrintTemplateRecord[]>([]);
  const [selectedCustomTemplateId, setSelectedCustomTemplateId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PrintTemplateRecord | null>(null);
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
        setSelectedCustomTemplateId(defaultTemplate ? defaultTemplate.id : null);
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

        showSavedMessage("Template deleted");
      })
      .catch(() => {
        showErrorMessage("Delete failed");
      });
  };

  return (
    <Layout>
      <div className="min-h-screen bg-[#f4f7fb] px-3 py-4 text-slate-800">
        <div className="min-h-[calc(100vh-120px)] rounded-2xl bg-white px-6 py-6 shadow-sm">
          <div className="mb-10 flex items-center justify-between">
            <h1 className="text-[18px] font-semibold text-slate-800">
              {t("Choose Template")}
            </h1>

            <button
              type="button"
              onClick={handleDesignTemplate}
              className="h-11 rounded-lg bg-[#0072bc] px-7 text-sm font-semibold text-white shadow-sm transition hover:bg-[#005f9e]"
            >
              {t("Design a Template")}
            </button>
          </div>

          <div className="scrollbar-hide mb-8 flex gap-3 overflow-x-auto px-7 pb-4">
            {categories.map((category) => {
              const isActive = category.key === activeCategory;
              const catTemplate = settings.categoryTemplates?.[category.key];
              return (
                <button
                  key={category.key}
                  type="button"
                  onClick={() => setActiveCategory(category.key)}
                  className={`group relative flex min-h-[54px] shrink-0 items-center gap-2 rounded-full border py-2 pl-6 pr-5 text-[14px] font-semibold shadow-sm transition ${
                    isActive
                      ? "border-[#0072bc] bg-[#0072bc] text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:border-[#0072bc] hover:text-[#0072bc]"
                  }`}
                >
                  <span>{t(category.label)}</span>
                  {catTemplate && (
                    <>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                          isActive
                            ? "bg-white/20 text-white"
                            : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        <Check size={12} strokeWidth={3} />
                        {t("Selected")}
                      </span>

                      <span
                        role="button"
                        tabIndex={0}
                        onClick={(event) =>
                          handleClearCategoryTemplate(category.key, event)
                        }
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            handleClearCategoryTemplate(category.key, event);
                          }
                        }}
                        title={t("Clear template selection")}
                        aria-label={t("Clear template selection")}
                        className={`inline-flex h-7 w-7 items-center justify-center rounded-full border transition ${
                          isActive
                            ? "border-white/35 bg-white/10 text-white hover:bg-white/20"
                            : "border-slate-200 bg-white text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                        }`}
                      >
                        <X size={14} strokeWidth={2.5} />
                      </span>
                    </>
                  )}
                </button>
              );
            })}
          </div>

          <div
            className="grid gap-x-20 gap-y-6 px-12 md:grid-cols-2 xl:grid-cols-4"
            dir="ltr"
          >
            {templates.map((template) => {
              const activeCatTemplate = settings.categoryTemplates?.[activeCategory];
              const selected =
                selectedCustomTemplateId === null &&
                (activeCatTemplate
                  ? activeCatTemplate === template.id
                  : activeCategory === "Invoice" && settings.invoiceTemplate === template.id);

              return (
                <button
                  key={template.id}
                  type="button"
                  onClick={() => handleBuiltInTemplateSelect(template.id)}
                  className={`mx-auto w-[248px] overflow-hidden rounded-lg border bg-white text-left shadow-sm transition hover:-translate-y-1 hover:shadow-lg ${
                    selected
                      ? "border-[#0072bc] ring-2 ring-[#0072bc]/20"
                      : "border-gray-300"
                  }`}
                >
                  <div className="flex h-[340px] items-start justify-center overflow-hidden bg-white px-4 pt-4">
                    <div className="h-[276px] w-[190px] overflow-hidden bg-white">
                      <div className="origin-top-left scale-[0.35]">
                        <div className="w-[540px]">{template.component}</div>
                      </div>
                    </div>
                  </div>

                  <div
                    className="bg-white px-4 py-5 text-center"
                    dir={isRTL ? "rtl" : "ltr"}
                  >
                    <h2 className="text-[16px] font-bold text-slate-800">
                      {t(template.name)}
                    </h2>

                    {selected && (
                      <p className="mt-3 text-sm font-semibold text-[#0072bc]">
                        {t("Selected")}
                      </p>
                    )}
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
                <div
                  key={`custom-${template.id}`}
                  className={`group relative mx-auto w-[248px] overflow-hidden rounded-lg border bg-white text-left shadow-sm transition hover:-translate-y-1 hover:shadow-lg ${
                    selected
                      ? "border-[#0072bc] ring-2 ring-[#0072bc]/20"
                      : "border-gray-300"
                  }`}
                >
                  <div className="absolute right-3 top-3 z-20 flex gap-2 opacity-0 transition group-hover:opacity-100">
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        handleCustomTemplateEdit(template.id);
                      }}
                      title={t("Edit")}
                      aria-label={t("Edit template")}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-[#0072bc] shadow-sm transition hover:bg-sky-50"
                    >
                      <Pencil size={15} />
                    </button>

                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        handleCustomTemplateDelete(template);
                      }}
                      title={t("Delete")}
                      aria-label={t("Delete template")}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-red-600 shadow-sm transition hover:bg-red-50"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleCustomTemplateSelect(template)}
                    className="block w-full text-left"
                  >
                    <div className="flex h-[340px] items-start justify-center overflow-hidden bg-white px-4 pt-4">
                      <div className="h-[276px] w-[190px] overflow-hidden bg-white">
                        <div className="origin-top-left scale-[0.19]">
                          <div className="w-[840px]">
                            <DesignerCanvas settings={designerSettings} preview />
                          </div>
                        </div>
                      </div>
                    </div>

                    <div
                      className="bg-white px-4 py-5 text-center"
                      dir={isRTL ? "rtl" : "ltr"}
                    >
                      <h2 className="truncate text-[16px] font-bold text-slate-800">
                        {template.template_name}
                      </h2>

                      {selected && (
                        <p className="mt-3 text-sm font-semibold text-[#0072bc]">
                          {t("Selected")}
                        </p>
                      )}
                    </div>
                  </button>
                </div>
              );
            })}
          </div>

          <div className="mt-8 flex items-center justify-end gap-3 border-t pt-5">
            <button
              type="button"
              onClick={() => navigate("/settings/print")}
              className="rounded-lg border border-gray-300 bg-white px-6 py-3 text-sm font-semibold text-slate-700 transition-all duration-200 hover:bg-gray-50 hover:shadow-sm"
            >
              {t("Back")}
            </button>

            <button
              type="button"
              onClick={handleSaveAndUpdate}
              className="rounded-lg bg-[#0072bc] px-6 py-3 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#005f9e] hover:shadow-md active:translate-y-0"
            >
              {t("Save and Update")}
            </button>
          </div>
        </div>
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
