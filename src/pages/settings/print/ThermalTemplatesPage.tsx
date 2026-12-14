import { useEffect, useState, useLayoutEffect, useRef, type ReactNode } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";

import Layout from "../../../components/layout/Layout";
import { useAuthStore } from "../../../store/authStore";
import {
  usePrintSettings,
  type ThermalTemplate,
} from "../../../context/PrintSettingsContext";
import { deletePrintTemplate,
  getPrintTemplates,
  savePrintSettings,
  setDefaultPrintTemplate,
  type PrintTemplateRecord,
} from "../../../services/printSettingsService";
import { resolveModeTemplate } from "../../../utils/printTemplateResolution";
import ThermalReceiptPreview, {
  CustomThermalReceipt,
  type ThermalTemplateState,
} from "../../../components/print/templates/thermal/ThermalReceiptPreview";
import type { InvoiceTemplateProps } from "../../../components/print/templates/invoice/invoiceTemplateTypes";
import { LINE_STYLES, LINE_WEIGHTS, type LineStyle, type LineWeight } from "../../../utils/thermalLines";
import {
  THERMAL_VARIANTS,
  thermalPresetId,
  thermalVariant,
} from "../../../components/print/templates/thermal/thermalVariants";



const thermalTemplates = Object.values(THERMAL_VARIANTS);

export default function ThermalTemplatesPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { settings, updateSetting } = usePrintSettings();
  const [toast, setToast] = useState<string | null>(null);
  const [customTemplates, setCustomTemplates] = useState<PrintTemplateRecord[]>(
    [],
  );
  const [defaultCustomId, setDefaultCustomId] = useState<number | null>(null);
  // Mirrors what a print uses (PrintRenderer): an explicit pick wins; the
  // default custom template applies only when nothing is picked.
  const businessCategory = useAuthStore((state) => state.businessCategory);
  const picked = resolveModeTemplate(settings, "thermal");
  const selectedCustomTemplateId =
    picked.kind === "custom" ? picked.id : picked.kind === "none" ? defaultCustomId : null;
  const selectedPresetId = thermalVariant(
    thermalPresetId(picked, settings.thermalTemplate, businessCategory),
  ).id;

  useEffect(() => {
    getPrintTemplates({
      print_type: "receipt",
      print_mode: "thermal",
    })
      .then((response) => {
        setCustomTemplates(response.data.data);

        const defaultTemplate = response.data.data.find(
          (template) => template.is_default,
        );

        if (defaultTemplate) {
          setDefaultCustomId(defaultTemplate.id);
        }
      })
      .catch(() => {
        setCustomTemplates([]);
      });
  }, []);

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

  const handleDesignTemplate = () => {
    localStorage.removeItem("thermalLayoutDesigner");
    navigate("/settings/print/thermal-designer");
  };

  const handleBuiltInTemplateSelect = (templateId: ThermalTemplate) => {
    updateSetting("thermalTemplate", templateId);
    // Own thermal slot: the shared selectedTemplate (regular Invoice pick)
    // and the dot-matrix pick stay untouched.
    updateSetting("modeTemplates", {
      ...settings.modeTemplates,
      thermal: templateId,
    });

    savePrintSettings({
      print_mode: "thermal",
    }).catch(() => {
      // Context/local storage still keeps the visible selection.
    });
  };

  const handleCustomTemplateDelete = (template: PrintTemplateRecord) => {
    if (!window.confirm(`Delete "${template.template_name}"? This cannot be undone.`)) return;

    deletePrintTemplate(template.id)
      .then(() => {
        setCustomTemplates((current) => current.filter((item) => item.id !== template.id));
        if (defaultCustomId === template.id) setDefaultCustomId(null);
        // Drop the local pick too, or the next autosave would write the deleted id back.
        if (picked.kind === "custom" && picked.id === template.id) {
          updateSetting("modeTemplates", { ...settings.modeTemplates, thermal: settings.thermalTemplate });
        }
        setToast("Template deleted");
        window.setTimeout(() => setToast(null), 2000);
      })
      .catch(() => {
        setToast("Could not delete the template");
        window.setTimeout(() => setToast(null), 3000);
      });
  };

  const handleCustomTemplateSelect = (template: PrintTemplateRecord) => {
    const selectedTemplate = `custom:thermal:${template.id}` as const;
    updateSetting("modeTemplates", {
      ...settings.modeTemplates,
      thermal: selectedTemplate,
    });

    setDefaultPrintTemplate(template.id).catch(() => {
      // The visible selection should still respond immediately.
    });

    savePrintSettings({
      print_mode: "thermal",
    }).catch(() => {
      // Local selection remains visible even if backend is offline.
    });
  };

  const handleCustomTemplateEdit = (template: PrintTemplateRecord) => {
    localStorage.removeItem("thermalLayoutDesigner");
    navigate(`/settings/print/thermal-designer?templateId=${template.id}`);
  };

  return (
    <Layout>
      <div className="min-h-screen bg-[#f5f7fb] px-6 py-6">
        {toast && (
          <div className="fixed right-6 top-6 z-50 rounded-lg bg-green-600 px-5 py-3 text-sm font-semibold text-white shadow-lg">
            {toast}
          </div>
        )}

        <div className="rounded-2xl bg-white px-6 py-6 shadow-sm">
          <div className="mb-10 flex items-center justify-between">
            <h1 className="text-[18px] font-semibold text-slate-900">
              Select Thermal Template
            </h1>

            <button
              type="button"
              onClick={handleDesignTemplate}
              className="rounded-lg bg-[#0072bc] px-7 py-3 font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#005f9e] hover:shadow-md active:translate-y-0"
            >
              + New Custom Template
            </button>
          </div>

          {customTemplates.length > 0 && (
            <>
              <div className="mb-6 mt-2 flex items-center gap-3">
                <span className="h-7 w-1 rounded-full bg-[#0072bc]" />

                <h2 className="text-[18px] font-bold text-slate-900">
                  Your Custom Templates
                </h2>
              </div>

              <div className="mb-12 grid grid-cols-1 gap-x-16 gap-y-10 md:grid-cols-2 xl:grid-cols-5">
                {customTemplates.map((template) => {
                  const selected = selectedCustomTemplateId === template.id;

                  return (
                    <div
                      key={`custom-${template.id}`}
                      className={`relative z-0 mx-auto w-[250px] overflow-hidden rounded-lg border bg-white text-left shadow-sm transition hover:-translate-y-1 hover:shadow-lg ${
                        selected
                          ? "border-[#0072bc] ring-2 ring-[#0072bc]/20"
                          : "border-gray-300"
                      }`}
                    >
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => handleCustomTemplateEdit(template)}
                          title="Edit"
                          aria-label={`Edit ${template.template_name}`}
                          className="absolute right-3 top-3 z-[1] flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-[#0072bc] shadow-sm hover:bg-blue-50"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCustomTemplateDelete(template)}
                          title="Delete"
                          aria-label={`Delete ${template.template_name}`}
                          className="absolute left-3 top-3 z-[1] flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-red-600 shadow-sm hover:bg-red-50"
                        >
                          <Trash2 size={14} />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleCustomTemplateSelect(template)}
                          className="block w-full text-left"
                        >
                          <div className="flex h-[470px] items-start justify-center overflow-hidden bg-white px-4 pt-4">
                            <CustomThermalTemplatePreview
                              template={
                                template.settings as unknown as ThermalTemplateState
                              }
                            />
                          </div>
                        </button>
                      </div>

                      <div className="bg-white px-4 py-5 text-center">
                        <h3 className="text-[18px] font-bold text-slate-600">
                          {template.template_name}
                        </h3>

                        {selected && (
                          <p className="mt-2 text-sm font-semibold text-[#0072bc]">
                            Selected
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          <div className="mb-6 flex items-center gap-3">
            <span className="h-7 w-1 rounded-full bg-slate-500" />

            <h2 className="text-[18px] font-bold text-slate-900">
              Professional Presets
            </h2>
          </div>

          <div className="mb-6 flex flex-wrap items-center gap-4 rounded-lg border border-gray-200 px-4 py-3 text-sm font-semibold text-slate-600">
            <span className="text-slate-900">Lines</span>
            <label className="flex items-center gap-2">
              Thickness
              <select
                className="rounded-md border border-gray-300 px-2 py-1 capitalize"
                value={settings.thermalLineWeight || "default"}
                onChange={(event) => updateSetting("thermalLineWeight", event.target.value as LineWeight)}
              >
                {LINE_WEIGHTS.map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
            </label>
            <label className="flex items-center gap-2">
              Style
              <select
                className="rounded-md border border-gray-300 px-2 py-1 capitalize"
                value={settings.thermalLineStyle || "default"}
                onChange={(event) => updateSetting("thermalLineStyle", event.target.value as LineStyle)}
              >
                {LINE_STYLES.map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={settings.thermalItemLines !== false}
                onChange={(event) => updateSetting("thermalItemLines", event.target.checked)}
              />
              Item table lines
            </label>
            <span className="text-xs font-normal text-slate-500">For the presets below. Custom templates: edit each line in the designer.</span>
          </div>

          <div className="grid grid-cols-1 gap-x-16 gap-y-10 md:grid-cols-2 xl:grid-cols-5">
            {thermalTemplates.map((template) => {
              const selected =
                selectedCustomTemplateId === null &&
                selectedPresetId === template.id;

              return (
                <button
                  key={template.id}
                  type="button"
                  onClick={() => handleBuiltInTemplateSelect(template.id)}
                  className={`overflow-hidden rounded-lg border bg-white text-left shadow-sm transition hover:-translate-y-1 hover:shadow-lg ${
                    selected
                      ? "border-[#0072bc] ring-2 ring-[#0072bc]/20"
                      : "border-gray-300"
                  }`}
                >
                  <div className="flex h-[470px] items-start justify-center overflow-hidden bg-white px-2 pt-2">
                    <BuiltInThermalPreview id={template.id} />
                  </div>

                  <div className="bg-white px-4 py-5 text-center">
                    <h3 className="text-[18px] font-bold text-slate-600">
                      {template.label}
                    </h3>

                    {selected && (
                      <p className="mt-2 text-sm font-semibold text-[#0072bc]">
                        Selected
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-10 flex justify-end">
            <button
              type="button"
              onClick={() => navigate("/settings/print")}
              className="h-12 rounded-lg bg-[#0072bc] px-7 font-semibold text-white hover:bg-[#005f9e]"
            >
              Back
            </button>
          </div>
        </div>
      </div>
    </Layout>
  );
}

const SAMPLE_PRINT_DATA: Partial<InvoiceTemplateProps> = {
  companyName: "PAYNTTAX",
  companyAddress: "Your shop address",
  companyPhone: "+971 4 000 0000",
  trn: "100000000000003",
  currencySymbol: "AED",
  country: "UAE",
  customerName: "Walk-in Customer",
  customerPhone: "",
  invoiceNo: "INV-000812",
  invoiceDate: "29-06-2026",
  paymentMode: "CASH",
  salesman: "Admin",
  items: [
    {
      name: "Laptop Stand", code: "100231", mrp: 60, description: "", qty: 1, price: 52, tax: 5, total: 54.6,
      taxableAmount: 52, taxAmount: 2.6,
      components: [{ component_name: "VAT", component_rate: 5, component_amount: 2.6 }],
    },
    {
      name: "Wireless Mouse", code: "100232", mrp: 15, description: "", qty: 2, price: 12, tax: 5, total: 25.2,
      taxableAmount: 24, taxAmount: 1.2,
      components: [{ component_name: "VAT", component_rate: 5, component_amount: 1.2 }],
    },
    {
      name: "Keyboard", code: "100233", mrp: 30, description: "", qty: 1, price: 24, tax: 5, total: 25.2,
      taxableAmount: 24, taxAmount: 1.2,
      components: [{ component_name: "VAT", component_rate: 5, component_amount: 1.2 }],
    },
  ],
  subtotal: 100,
  taxAmount: 5,
  discount: 0,
  total: 105,
};

/** Live preview: the same component and layout the printer uses. */
function BuiltInThermalPreview({ id }: { id: ThermalTemplate }) {
  return (
    <FitReceipt maxHeight={460} maxScale={0.6}>
      <div style={{ width: 320 }}>
        <ThermalReceiptPreview
          printData={SAMPLE_PRINT_DATA as InvoiceTemplateProps}
          builtInTemplate={id}
        />
      </div>
    </FitReceipt>
  );
}

/** The saved layout drawn by the same renderer that prints it, filled with sample data. */
function CustomThermalTemplatePreview({
  template,
}: {
  template: ThermalTemplateState;
}) {
  return (
    <FitReceipt maxHeight={450} maxScale={0.72}>
      <CustomThermalReceipt template={template} printData={SAMPLE_PRINT_DATA} />
    </FitReceipt>
  );
}

/** Shrinks a card preview until the whole receipt shows; a long bill is never cut off. */
function FitReceipt({ maxHeight, maxScale, children }: { maxHeight: number; maxScale: number; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(maxScale);

  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const fit = () => {
      // offsetHeight ignores the transform, so this is the full-size height.
      const height = node.offsetHeight;
      if (height > 0) setScale(Math.min(maxScale, maxHeight / height));
    };
    fit();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(fit);
    observer.observe(node);
    return () => observer.disconnect();
  }, [maxHeight, maxScale]);

  return (
    <div ref={ref} className="pointer-events-none h-fit origin-top" style={{ transform: `scale(${scale})` }}>
      {children}
    </div>
  );
}
