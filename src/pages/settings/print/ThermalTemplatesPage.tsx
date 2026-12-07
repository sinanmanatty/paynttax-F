import { useEffect, useState } from "react";
import { Pencil } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";

import Layout from "../../../components/layout/Layout";
import { useAuthStore } from "../../../store/authStore";
import {
  usePrintSettings,
  type ThermalTemplate,
} from "../../../context/PrintSettingsContext";
import {
  getPrintTemplates,
  savePrintSettings,
  setDefaultPrintTemplate,
  type PrintTemplateRecord,
} from "../../../services/printSettingsService";
import { resolveModeTemplate } from "../../../utils/printTemplateResolution";
import ThermalReceiptPreview from "../../../components/print/templates/thermal/ThermalReceiptPreview";
import type { InvoiceTemplateProps } from "../../../components/print/templates/invoice/invoiceTemplateTypes";
import {
  THERMAL_VARIANTS,
  thermalPresetId,
  thermalVariant,
} from "../../../components/print/templates/thermal/thermalVariants";

type ThermalElement = {
  id: string;
  type: "text" | "image" | "line" | "table" | "qr";
  label: string;
  x: number;
  y: number;
  width?: number;
  height?: number;
  fontSize?: number;
  bold?: boolean;
  align?: "left" | "center" | "right";
};

type ThermalTemplateState = {
  name: string;
  widthCm: number;
  heightCm: number;
  elements: ThermalElement[];
};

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
                          onClick={() => handleCustomTemplateSelect(template)}
                          className="block w-full text-left"
                        >
                          <div className="flex h-[330px] items-start justify-center overflow-hidden bg-white px-4 pt-4">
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
  companyName: "MySale App",
  companyAddress: "Zeest, Gajala Trading, Dubai, UAE",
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
    <div
      className="pointer-events-none origin-top"
      style={{ width: 320, transform: "scale(0.6)" }}
    >
      <ThermalReceiptPreview
        printData={SAMPLE_PRINT_DATA as InvoiceTemplateProps}
        builtInTemplate={id}
      />
    </div>
  );
}

function CustomThermalTemplatePreview({
  template,
}: {
  template: ThermalTemplateState;
}) {
  const scale = 12;
  const safeTemplate = {
    widthCm: template.widthCm || 8,
    heightCm: template.heightCm || 28,
    elements: Array.isArray(template.elements) ? template.elements : [],
  };

  return (
    <div
      className="relative overflow-hidden bg-white text-black shadow-sm"
      style={{
        width: `${safeTemplate.widthCm * scale}px`,
        height: `${safeTemplate.heightCm * scale}px`,
        transform: "scale(0.86)",
        transformOrigin: "top center",
      }}
    >
      {safeTemplate.elements.map((element) => {
        if (element.type === "line") {
          return (
            <div
              key={element.id}
              className="absolute border-t border-black"
              style={{
                left: `${element.x * scale}px`,
                top: `${element.y * scale}px`,
                width: `${(element.width || 1) * scale}px`,
              }}
            />
          );
        }

        if (element.type === "image" || element.type === "qr") {
          return (
            <div
              key={element.id}
              className="absolute flex items-center justify-center border border-slate-300 bg-slate-50 text-[8px] text-slate-400"
              style={{
                left: `${element.x * scale}px`,
                top: `${element.y * scale}px`,
                width: `${(element.width || 2) * scale}px`,
                height: `${(element.height || 1) * scale}px`,
              }}
            >
              {element.type === "qr" ? "QR" : element.label}
            </div>
          );
        }

        if (element.type === "table") {
          return (
            <div
              key={element.id}
              className="absolute bg-slate-50 px-1 py-0.5 text-[8px] font-bold text-slate-700"
              style={{
                left: `${element.x * scale}px`,
                top: `${element.y * scale}px`,
                width: `${(element.width || 8) * scale}px`,
              }}
            >
              {element.label}
            </div>
          );
        }

        return (
          <div
            key={element.id}
            className="absolute truncate"
            style={{
              left: `${element.x * scale}px`,
              top: `${element.y * scale}px`,
              width: element.width ? `${element.width * scale}px` : undefined,
              fontSize: `${Math.max(6, (element.fontSize || 8) * 0.75)}px`,
              fontWeight: element.bold ? 800 : 500,
              textAlign: element.align || "left",
            }}
          >
            {element.label}
          </div>
        );
      })}
    </div>
  );
}
