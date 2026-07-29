import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Pencil, Trash2, X } from "lucide-react";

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
  "Invoice",
  "Purchase",
  "Quotation",
  "RFQ Issued",
  "Sale Return",
  "Purchase Return",
  "Sale Order",
  "Purchase Order",
  "Delivery Note",
];

// Map display category names to API print_type values.
const CATEGORY_TO_PRINT_TYPE: Record<string, string> = {
  Invoice:          "sales_invoice",
  Purchase:         "purchase_invoice",
  Quotation:        "quotation",
  "RFQ Issued":     "rfq",
  "Sale Return":    "sales_return",
  "Purchase Return":"purchase_return",
  "Sale Order":     "sales_order",
  "Purchase Order": "purchase_order",
  "Delivery Note":  "delivery_note",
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
  const [toast, setToast] = useState<string | null>(null);
  const [customTemplates, setCustomTemplates] = useState<PrintTemplateRecord[]>([]);
  const [selectedCustomTemplateId, setSelectedCustomTemplateId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PrintTemplateRecord | null>(null);
  const [activeCategory, setActiveCategory] = useState("Invoice");

  useEffect(() => {
    const printType = CATEGORY_TO_PRINT_TYPE[activeCategory] ?? "sales_invoice";

    setCustomTemplates([]);
    setSelectedCustomTemplateId(null);

    getPrintTemplates({
      print_type: printType,
      print_mode: "regular",
    })
      .then((response) => {
        setCustomTemplates(response.data.data);

        const defaultTemplate = response.data.data.find(
          (template) => template.is_default,
        );

        if (defaultTemplate) {
          setSelectedCustomTemplateId(defaultTemplate.id);
        }
      })
      .catch(() => {
        setCustomTemplates([]);
      });

    getPrintSettings()
      .then((response) => {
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
  }, [activeCategory]);

  useEffect(() => {
    const message = (location.state as { toast?: string } | null)?.toast;

    if (!message) return;

    setToast(message);
    window.history.replaceState({}, document.title);

    const timeout = window.setTimeout(() => {
      setToast(null);
    }, 2000);

    return () => window.clearTimeout(timeout);
  }, [location.state]);

  const handleSaveAndUpdate = () => {
    navigate("/settings/print");
  };

  const handleDesignTemplate = () => {
    localStorage.removeItem("regularTemplateDesigner");
    navigate(
      `/settings/print/template-designer?category=${encodeURIComponent(
        activeCategory,
      )}`,
    );
  };

  const handleClearCategoryTemplate = (category: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = { ...settings.categoryTemplates };
    delete updated[category];
    updateSetting("categoryTemplates", updated);
    if (category === "Invoice") {
      updateSetting("invoiceTemplate", "classic");
    }
    updateSetting("selectedTemplate", null);
    updateSetting("designerSettings", null);
  };

  const handleBuiltInTemplateSelect = (templateId: InvoiceTemplate) => {
    setSelectedCustomTemplateId(null);

    // Save per-category and keep invoiceTemplate in sync for the "Invoice" category
    const updatedCategoryTemplates = {
      ...settings.categoryTemplates,
      [activeCategory]: templateId,
    };
    updateSetting("categoryTemplates", updatedCategoryTemplates);
    updateSetting("selectedTemplate", templateId);
    updateSetting("designerSettings", null);
    if (activeCategory === "Invoice") {
      updateSetting("invoiceTemplate", templateId);
    }

    savePrintSettings({
      print_mode: "regular",
      selected_template: templateId,
    }).catch(() => {});
  };

  const handleCustomTemplateSelect = (template: PrintTemplateRecord) => {
    setSelectedCustomTemplateId(template.id);
    const customTemplateKey = `custom:${template.id}` as const;
    const updatedCategoryTemplates = {
      ...settings.categoryTemplates,
      [activeCategory]: customTemplateKey,
    };
    updateSetting("categoryTemplates", updatedCategoryTemplates);
    if (activeCategory === "Invoice") {
      updateSetting("invoiceTemplate", "classic");
    }
    updateSetting("selectedTemplate", customTemplateKey);
    updateSetting(
      "designerSettings",
      template.settings as Partial<DesignerSettings>,
    );

    setDefaultPrintTemplate(template.id).catch(() => {
      // The visible selection should still respond immediately.
    });

    savePrintSettings({
      print_mode: "regular",
      selected_template: `custom:${template.id}`,
      designer_settings: template.settings,
    }).catch(() => {
      // Local selection remains visible even if backend is offline.
    });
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

        setToast(t("Template deleted"));
        window.setTimeout(() => setToast(null), 2000);
      })
      .catch(() => {
        setToast(t("Delete failed"));
        window.setTimeout(() => setToast(null), 2000);
      });
  };

  return (
    <Layout>
      <div className="min-h-screen bg-[#f4f7fb] px-3 py-4 text-slate-800">
        {toast && (
          <div className="fixed right-6 top-6 z-50 rounded-lg bg-green-600 px-5 py-3 text-sm font-semibold text-white shadow-lg">
            {toast}
          </div>
        )}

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
              const isActive = category === activeCategory;
              const catTemplate = settings.categoryTemplates?.[category];
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => setActiveCategory(category)}
                  className={`relative h-[54px] shrink-0 rounded-full border px-6 text-[14px] font-semibold shadow-sm transition ${
                    isActive
                      ? "border-[#0072bc] bg-[#0072bc] text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:border-[#0072bc] hover:text-[#0072bc]"
                  }`}
                >
                  {t(category)}
                  {catTemplate && (
                    <span
                      className="ml-2 inline-flex items-center gap-0.5 rounded-full bg-green-500 pl-1.5 pr-1 py-0.5 text-[10px] font-bold text-white"
                      onClick={(e) => handleClearCategoryTemplate(category, e)}
                      title={t("Clear template selection")}
                    >
                      ✓
                      <X size={9} strokeWidth={3} />
                    </span>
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
