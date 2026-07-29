import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Eye,
  Grid3X3,
  Image,
  Plus,
  Save,
  Trash2,
  Type,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";

import {
  createPrintTemplate,
  getPrintTemplate,
  savePrintSettings,
  type PrintTemplateRecord,
  updatePrintTemplate,
} from "../../../services/printSettingsService";
import { useLanguage } from "../../../i18n";
import {
  usePrintSettings,
  type SelectedPrintTemplate,
} from "../../../context/PrintSettingsContext";

type ElementType = "text" | "image" | "line" | "table" | "qr";

type TableColumn = {
  id: string;
  header: string;
  binding: string;
  offsetX: number;
  width: number;
};

type ThermalElement = {
  id: string;
  type: ElementType;
  label: string;
  binding?: string;
  secondaryLabel?: string;
  x: number;
  y: number;
  width?: number;
  height?: number;
  fontSize?: number;
  bold?: boolean;
  align?: "left" | "center" | "right";
  columns?: TableColumn[];
};

type ThermalTemplateState = {
  name: string;
  widthCm: number;
  heightCm: number;
  elements: ThermalElement[];
};

const SCALE = 34;

const defaultTemplate: ThermalTemplateState = {
  name: "Standard Thermal Receipt",
  widthCm: 8,
  heightCm: 28,
  elements: [
    {
      id: "logo",
      type: "image",
      label: "LOGO",
      x: 2.6,
      y: 0.5,
      width: 2.8,
      height: 1.5,
      align: "center",
    },
    {
      id: "company-name",
      type: "text",
      label: "COMPANYDETAILS.COMPANYNAME",
      binding: "companyDetails.companyName",
      x: 0.4,
      y: 2.25,
      width: 7.2,
      fontSize: 12,
      bold: true,
      align: "center",
    },
    {
      id: "company-local",
      type: "text",
      label: "COMPANYDETAILS.COMPANYLOCALNAME",
      binding: "companyDetails.companyLocalName",
      x: 0.4,
      y: 3.05,
      width: 7.2,
      fontSize: 10,
      bold: true,
      align: "center",
    },
    {
      id: "address",
      type: "text",
      label: "COMPANYDETAILS.ADDRESS",
      binding: "companyDetails.address",
      x: 1.2,
      y: 4.15,
      width: 5.6,
      fontSize: 7,
      align: "center",
    },
    {
      id: "phone",
      type: "text",
      label: "COMPANYDETAILS.PHONENO",
      binding: "companyDetails.phoneNo",
      x: 1.2,
      y: 4.82,
      width: 5.6,
      fontSize: 7,
      align: "center",
    },
    {
      id: "tax",
      type: "text",
      label: "COMPANYDETAILS.TAXNO",
      binding: "companyDetails.taxNo",
      x: 1.2,
      y: 5.5,
      width: 5.6,
      fontSize: 7,
      bold: true,
      align: "center",
    },
    { id: "line-1", type: "line", label: "line", x: 0.25, y: 6.55, width: 7.5 },
    {
      id: "invoice-title",
      type: "text",
      label: "SIMPLIFIED TAX INVOICE",
      x: 0.8,
      y: 7.05,
      width: 6.4,
      fontSize: 9,
      bold: true,
      align: "center",
    },
    {
      id: "invoice-label",
      type: "text",
      label: "Invoice No:",
      x: 0.25,
      y: 8.65,
      width: 2,
      fontSize: 7,
    },
    {
      id: "invoice-no",
      type: "text",
      label: "DETAILS.INVOICENO",
      binding: "details.invoiceNo",
      x: 3,
      y: 8.65,
      width: 4,
      fontSize: 7,
      bold: true,
    },
    {
      id: "date-label",
      type: "text",
      label: "Date:",
      x: 0.25,
      y: 9.55,
      width: 2,
      fontSize: 7,
    },
    {
      id: "date",
      type: "text",
      label: "DETAILS.SALEDATE",
      binding: "details.saleDate",
      x: 3,
      y: 9.55,
      width: 4,
      fontSize: 7,
    },
    {
      id: "customer-label",
      type: "text",
      label: "Customer:",
      secondaryLabel: "Customer:",
      x: 0.25,
      y: 10.45,
      width: 2.2,
      fontSize: 7,
    },
    {
      id: "customer",
      type: "text",
      label: "DETAILS.CUSTOMERNAME",
      binding: "details.customerName",
      x: 3,
      y: 10.45,
      width: 4,
      fontSize: 7,
    },
    {
      id: "line-2",
      type: "line",
      label: "line",
      x: 0.25,
      y: 11.55,
      width: 7.5,
    },
    {
      id: "items-table",
      type: "table",
      label: "ITEMS TABLE TABLE",
      binding: "items",
      x: 0,
      y: 12.05,
      width: 8,
      height: 1,
      fontSize: 10,
      bold: true,
      columns: [
        { id: "sl", header: "SL", binding: "sl", offsetX: 0.2, width: 0.7 },
        {
          id: "desc",
          header: "Description",
          binding: "description",
          offsetX: 0.9,
          width: 3.8,
        },
        { id: "qty", header: "Qty", binding: "qty", offsetX: 3.8, width: 1 },
        {
          id: "rate",
          header: "Rate",
          binding: "rate",
          offsetX: 4.8,
          width: 1.4,
        },
        {
          id: "total",
          header: "Total",
          binding: "netAmount",
          offsetX: 6.2,
          width: 1.4,
        },
      ],
    },
    { id: "line-3", type: "line", label: "line", x: 0.25, y: 18.8, width: 7.5 },
    {
      id: "gross-label",
      type: "text",
      label: "Gross Total:",
      x: 0.25,
      y: 19.35,
      width: 2.5,
      fontSize: 7,
    },
    {
      id: "gross",
      type: "text",
      label: "DETAILS.GROSSAMOUNT",
      binding: "details.grossAmount",
      x: 4.65,
      y: 19.35,
      width: 3,
      fontSize: 7,
      align: "right",
    },
    {
      id: "vat-label",
      type: "text",
      label: "VAT (15%):",
      x: 0.25,
      y: 20.25,
      width: 2.5,
      fontSize: 7,
    },
    {
      id: "vat",
      type: "text",
      label: "DETAILS.TAXAMOUNT",
      binding: "details.taxAmount",
      x: 4.65,
      y: 20.25,
      width: 3,
      fontSize: 7,
      align: "right",
    },
    {
      id: "net-label",
      type: "text",
      label: "Net Amount:",
      x: 0.25,
      y: 21.15,
      width: 2.5,
      fontSize: 8,
      bold: true,
    },
    {
      id: "net",
      type: "text",
      label: "DETAILS.NETAMOUNT",
      binding: "details.netAmount",
      x: 4.65,
      y: 21.15,
      width: 3,
      fontSize: 8,
      bold: true,
      align: "right",
    },
    {
      id: "qr-zatca",
      type: "qr",
      label: "ZATCA QR",
      binding: "qr_zatca",
      x: 2.65,
      y: 22.55,
      width: 2.7,
      height: 2.7,
    },
    {
      id: "thanks",
      type: "text",
      label: "THANK YOU FOR YOUR BUSINESS!",
      x: 1.35,
      y: 25.55,
      width: 5.3,
      fontSize: 6,
      align: "center",
    },
  ],
};

function loadTemplate(): ThermalTemplateState {
  const saved = localStorage.getItem("thermalLayoutDesigner");
  if (!saved) return defaultTemplate;

  try {
    return { ...defaultTemplate, ...JSON.parse(saved) };
  } catch {
    return defaultTemplate;
  }
}

export default function ThermalDesignerPage() {
  const navigate = useNavigate();
  const { t, isRTL } = useLanguage();
  const { settings: printSettings, updateSetting: updatePrintSetting } =
    usePrintSettings();
  const [searchParams] = useSearchParams();
  const editingTemplateId = Number(searchParams.get("templateId"));
  const isEditingTemplate =
    Number.isFinite(editingTemplateId) && editingTemplateId > 0;
  const hydrated = useRef(!isEditingTemplate);

  const [template, setTemplate] = useState<ThermalTemplateState>(() =>
    isEditingTemplate ? defaultTemplate : loadTemplate(),
  );
  const [selectedId, setSelectedId] = useState("items-table");
  const [mode, setMode] = useState<"design" | "preview">("design");
  const [zoom, setZoom] = useState(100);
  const [saveStatus, setSaveStatus] = useState<
    "idle" | "saving" | "saved" | "error"
  >("idle");
  const [loadedTemplate, setLoadedTemplate] =
    useState<PrintTemplateRecord | null>(null);

  const selectedElement = useMemo(
    () => template.elements.find((element) => element.id === selectedId),
    [template.elements, selectedId],
  );

  useEffect(() => {
    if (!isEditingTemplate) return;

    getPrintTemplate(editingTemplateId)
      .then((response) => {
        setLoadedTemplate(response.data.data);
        setTemplate({
          ...defaultTemplate,
          ...(response.data.data.settings as Partial<ThermalTemplateState>),
        });
      })
      .catch(() => {
        setSaveStatus("error");
      })
      .finally(() => {
        hydrated.current = true;
      });
  }, [editingTemplateId, isEditingTemplate]);

  useEffect(() => {
    if (!hydrated.current) return;

    localStorage.setItem("thermalLayoutDesigner", JSON.stringify(template));
  }, [template]);

  const updateTemplate = <K extends keyof ThermalTemplateState>(
    key: K,
    value: ThermalTemplateState[K],
  ) => {
    setTemplate((prev) => ({ ...prev, [key]: value }));
  };

  const updateElement = <K extends keyof ThermalElement>(
    key: K,
    value: ThermalElement[K],
  ) => {
    if (!selectedElement) return;

    setTemplate((prev) => ({
      ...prev,
      elements: prev.elements.map((element) =>
        element.id === selectedElement.id
          ? { ...element, [key]: value }
          : element,
      ),
    }));
  };

  const updateTableColumn = <K extends keyof TableColumn>(
    columnId: string,
    key: K,
    value: TableColumn[K],
  ) => {
    if (!selectedElement || selectedElement.type !== "table") return;

    updateElement(
      "columns",
      (selectedElement.columns || []).map((column) =>
        column.id === columnId ? { ...column, [key]: value } : column,
      ),
    );
  };

  const addTableColumn = () => {
    if (!selectedElement || selectedElement.type !== "table") return;

    updateElement("columns", [
      ...(selectedElement.columns || []),
      {
        id: `column-${Date.now()}`,
        header: "New",
        binding: "newField",
        offsetX: 0.2,
        width: 1,
      },
    ]);
  };

  const removeTableColumn = (columnId: string) => {
    if (!selectedElement || selectedElement.type !== "table") return;

    updateElement(
      "columns",
      (selectedElement.columns || []).filter(
        (column) => column.id !== columnId,
      ),
    );
  };

  const addTextElement = () => {
    const id = `text-${Date.now()}`;

    setTemplate((prev) => ({
      ...prev,
      elements: [
        ...prev.elements,
        {
          id,
          type: "text",
          label: "New Text",
          x: 0.5,
          y: 1,
          width: 4,
          fontSize: 8,
        },
      ],
    }));

    setSelectedId(id);
  };

  const removeSelected = () => {
    if (!selectedElement) return;

    setTemplate((prev) => ({
      ...prev,
      elements: prev.elements.filter((element) => element.id !== selectedId),
    }));

    setSelectedId(template.elements[0]?.id || "");
  };

  const clearCanvas = () => {
    const confirmed = window.confirm(t("Clear everything?"));

    if (!confirmed) return;

    const clearedTemplate = {
      ...template,
      elements: [],
    };

    setTemplate(clearedTemplate);
    setSelectedId("");
    localStorage.removeItem("thermalLayoutDesigner");
  };

  const publishTemplate = () => {
    localStorage.setItem("thermalLayoutDesigner", JSON.stringify(template));
    setSaveStatus("saving");

    const payload = {
      template_name: template.name || "Custom Thermal Receipt",
      print_type: loadedTemplate?.print_type || "receipt",
      print_mode: loadedTemplate?.print_mode || "thermal",
      selected_template: loadedTemplate?.selected_template || "thermal_custom",
      settings: template as unknown as Record<string, unknown>,
      is_default: loadedTemplate?.is_default ?? false,
    };

    const saveTemplate =
      Number.isFinite(editingTemplateId) && editingTemplateId > 0
        ? updatePrintTemplate(editingTemplateId, {
            ...payload,
            note: "Thermal template edited",
          })
        : createPrintTemplate(payload);

    saveTemplate
      .then((templateResponse) => {
        const selectedTemplate =
          `custom:thermal:${templateResponse.data.data.id}` as SelectedPrintTemplate;

        updatePrintSetting("printMode", "thermal");
        updatePrintSetting("selectedTemplate", selectedTemplate);

        return savePrintSettings({
          print_mode: "thermal",
          selected_template: selectedTemplate,
          regular_settings: {
            global_settings: {
              ...printSettings,
              printMode: "thermal",
              selectedTemplate,
            } as unknown as Record<string, unknown>,
          },
        });
      })
      .then(() => {
        setSaveStatus("saved");
        localStorage.removeItem("thermalLayoutDesigner");
        setTemplate(defaultTemplate);
        navigate("/settings/print/thermal-templates", {
          state: { toast: "Successfully saved" },
        });
      })
      .catch(() => {
        setSaveStatus("error");
      });
  };

  return (
    <div
      className="h-screen overflow-hidden bg-[#f4f7fb] text-[#061b44]"
      dir={isRTL ? "rtl" : "ltr"}
    >
      <header className="flex h-[86px] items-center justify-between border-b border-gray-200 bg-white px-7">
        <div className="flex items-center gap-5">
          <button
            type="button"
            onClick={() => navigate("/settings/print")}
            className="rounded p-1 text-slate-500 hover:bg-slate-100"
          >
            <ArrowLeft size={24} />
          </button>

          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              {t("Thermal Designer")}
            </p>
            <h1 className="text-lg font-bold">
              {isRTL ? t(template.name) : template.name}
            </h1>
          </div>
        </div>

        <div className="flex items-center overflow-hidden rounded-full border border-gray-200 bg-slate-100">
          <button
            type="button"
            onClick={() => setZoom((prev) => Math.max(70, prev - 10))}
            className="px-4 py-3 text-slate-500 hover:bg-white"
          >
            <ZoomOut size={20} />
          </button>

          <span className="px-5 font-bold">{zoom}%</span>

          <button
            type="button"
            onClick={() => setZoom((prev) => Math.min(150, prev + 10))}
            className="px-4 py-3 text-slate-500 hover:bg-white"
          >
            <ZoomIn size={20} />
          </button>

          <button className="border-l px-4 py-3 text-blue-600">
            <Grid3X3 size={20} />
          </button>

          <button className="px-4 py-3 text-blue-600">
            <Eye size={20} />
          </button>

          <button
            type="button"
            onClick={clearCanvas}
            className="px-4 py-3 text-red-500"
            title={t("Clear everything")}
            aria-label={t("Clear everything")}
          >
            <Trash2 size={19} />
          </button>
        </div>

        <div className="flex items-center gap-4">
          {saveStatus !== "idle" && (
            <span
              className={`text-sm font-semibold ${
                saveStatus === "error" ? "text-red-600" : "text-slate-500"
              }`}
            >
              {saveStatus === "saving"
                ? t("Saving...")
                : saveStatus === "saved"
                  ? t("Saved")
                  : t("Save failed")}
            </span>
          )}

          <div className="flex overflow-hidden rounded-lg border border-gray-300">
            <button
              type="button"
              onClick={() => setMode("design")}
              className={`h-12 px-7 font-semibold ${
                mode === "design"
                  ? "bg-[#0073c8] text-white"
                  : "bg-white text-[#0073c8]"
              }`}
            >
              {t("Design")}
            </button>

            <button
              type="button"
              onClick={() => setMode("preview")}
              className={`h-12 px-7 font-semibold ${
                mode === "preview"
                  ? "bg-[#0073c8] text-white"
                  : "bg-white text-[#0073c8]"
              }`}
            >
              {t("Preview")}
            </button>
          </div>

          <button
            type="button"
            onClick={publishTemplate}
            className="flex h-12 items-center gap-3 rounded-lg bg-[#0073c8] px-8 font-bold text-white hover:bg-[#005fa6]"
          >
            <Save size={19} />
            {t("Publish")}
          </button>
        </div>
      </header>

      <div className="grid h-[calc(100vh-86px)] grid-cols-[280px_minmax(0,1fr)_360px] overflow-hidden">
        <aside className="border-r border-gray-200 bg-white">
          <div className="border-b border-gray-200 p-5">
            <button
              type="button"
              onClick={addTextElement}
              className="flex w-full items-center justify-center gap-3 rounded-lg border border-[#0073c8] py-3 text-sm font-semibold text-[#0073c8] hover:bg-blue-50"
            >
              <Plus size={18} />
              {t("Add Element")}
            </button>
          </div>

          <div className="h-[calc(100vh-177px)] overflow-auto p-5">
            <h2 className="mb-5 text-sm font-bold uppercase tracking-wide text-slate-400">
              {t("Layers")}
            </h2>

            <div className="space-y-1">
              {template.elements.map((element) => {
                const active = element.id === selectedId;

                return (
                  <button
                    key={element.id}
                    type="button"
                    onClick={() => setSelectedId(element.id)}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-[13px] font-semibold ${
                      active
                        ? "bg-blue-50 text-slate-800 ring-1 ring-blue-200"
                        : "text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {element.type === "image" || element.type === "qr" ? (
                      <Image size={17} className="shrink-0 text-purple-500" />
                    ) : element.type === "table" ? (
                      <span className="shrink-0 text-lg font-black text-emerald-500">
                        |||
                      </span>
                    ) : (
                      <Type size={17} className="shrink-0 text-blue-500" />
                    )}

                    <span className="min-w-0 truncate whitespace-nowrap">
                      {isRTL ? t(element.label) : element.label}
                    </span>
                  </button>
                );
              })}
            </div>

            <button className="mt-8 flex items-center gap-3 text-sm font-semibold text-slate-500">
              <Grid3X3 size={18} />
              {t("Load Preset")}
            </button>
          </div>
        </aside>

        <main className="overflow-auto bg-[#f4f7fb] p-10">
          <div
            className="mx-auto origin-top"
            style={{
              width: `${template.widthCm * SCALE}px`,
              minHeight: `${template.heightCm * SCALE}px`,
              transform: `scale(${zoom / 100})`,
            }}
          >
            <div
              className="relative bg-white shadow-xl"
              style={{
                width: `${template.widthCm * SCALE}px`,
                height: `${template.heightCm * SCALE}px`,
                backgroundImage:
                  mode === "design"
                    ? "radial-gradient(#d8e2ef 1px, transparent 1px)"
                    : "none",
                backgroundSize: "10px 10px",
              }}
            >
              {template.elements.map((element) => {
                const active = element.id === selectedId;

                if (element.type === "line") {
                  return (
                    <button
                      key={element.id}
                      type="button"
                      onClick={() => setSelectedId(element.id)}
                      className={`absolute border-t-2 ${
                        active ? "border-blue-500" : "border-black"
                      }`}
                      style={{
                        left: `${element.x * SCALE}px`,
                        top: `${element.y * SCALE}px`,
                        width: `${(element.width || 1) * SCALE}px`,
                      }}
                    />
                  );
                }

                if (element.type === "image" || element.type === "qr") {
                  return (
                    <button
                      key={element.id}
                      type="button"
                      onClick={() => setSelectedId(element.id)}
                      className={`absolute flex flex-col items-center justify-center border bg-slate-50 text-slate-400 ${
                        active ? "border-blue-500" : "border-slate-200"
                      }`}
                      style={{
                        left: `${element.x * SCALE}px`,
                        top: `${element.y * SCALE}px`,
                        width: `${(element.width || 2) * SCALE}px`,
                        height: `${(element.height || 1) * SCALE}px`,
                      }}
                    >
                      {element.type === "qr" ? (
                        <>
                          <div className="mb-2 grid grid-cols-3 gap-1">
                            <span className="h-2 w-2 bg-slate-400" />
                            <span className="h-2 w-2 bg-slate-300" />
                            <span className="h-2 w-2 bg-slate-400" />
                            <span className="h-2 w-2 bg-slate-300" />
                            <span className="h-2 w-2 bg-slate-400" />
                            <span className="h-2 w-2 bg-slate-300" />
                            <span className="h-2 w-2 bg-slate-400" />
                            <span className="h-2 w-2 bg-slate-300" />
                            <span className="h-2 w-2 bg-slate-400" />
                          </div>
                          <span className="mt-1 text-[10px]">
                            {isRTL ? t(element.label) : element.label}
                          </span>
                        </>
                      ) : (
                        <>
                          <Image size={22} />
                          <span className="mt-1 text-[10px]">
                            {isRTL ? t(element.label) : element.label}
                          </span>
                        </>
                      )}
                    </button>
                  );
                }

                if (element.type === "table") {
                  return (
                    <button
                      key={element.id}
                      type="button"
                      onClick={() => setSelectedId(element.id)}
                      className={`absolute px-3 py-2 text-left font-bold text-emerald-700 ${
                        active
                          ? "border-2 border-emerald-500 bg-emerald-50"
                          : "bg-emerald-50"
                      }`}
                      style={{
                        left: `${element.x * SCALE}px`,
                        top: `${element.y * SCALE}px`,
                        width: `${(element.width || 8) * SCALE}px`,
                        fontSize: `${element.fontSize || 10}px`,
                      }}
                    >
                      <span className="mr-2 text-base font-black">|||</span>
                      {isRTL ? t(element.label) : element.label}
                    </button>
                  );
                }

                return (
                  <button
                    key={element.id}
                    type="button"
                    onClick={() => setSelectedId(element.id)}
                    className={`absolute text-left ${
                      active ? "rounded bg-blue-600 px-2 py-1 text-white" : ""
                    }`}
                    style={{
                      left: `${element.x * SCALE}px`,
                      top: `${element.y * SCALE}px`,
                      width: element.width
                        ? `${element.width * SCALE}px`
                        : undefined,
                      fontSize: `${element.fontSize || 8}px`,
                      fontWeight: element.bold ? 800 : 500,
                      textAlign: element.align || "left",
                    }}
                  >
                    {isRTL ? t(element.label) : element.label}
                  </button>
                );
              })}
            </div>
          </div>
        </main>

        <aside className="overflow-auto border-l border-gray-200 bg-white">
          <div className="border-b border-gray-200 p-5">
            <h2 className="text-sm font-bold">{t("Properties")}</h2>
          </div>

          <div className="space-y-6 p-5 text-sm">
            <section>
              <h3 className="mb-3 text-xs font-bold uppercase text-slate-500">
                {t("Page Layout")}
              </h3>

              <InputField
                label="Template Name"
                value={template.name}
                onChange={(value) => updateTemplate("name", value)}
              />

              <div className="mt-3 grid grid-cols-2 gap-3">
                <NumberField
                  label="Width (cm)"
                  value={template.widthCm}
                  onChange={(value) => updateTemplate("widthCm", value)}
                />

                <NumberField
                  label="Height (cm)"
                  value={template.heightCm}
                  onChange={(value) => updateTemplate("heightCm", value)}
                />
              </div>
            </section>

            {selectedElement && selectedElement.type === "table" && (
              <section>
                <h3 className="mb-3 flex items-center justify-between text-xs font-bold uppercase text-slate-500">
                  {t("Table Columns")}
                  <button
                    type="button"
                    onClick={removeSelected}
                    className="text-red-500"
                  >
                    <Trash2 size={16} />
                  </button>
                </h3>

                <InputField
                  label="Display Label"
                  value={selectedElement.label}
                  onChange={(value) => updateElement("label", value)}
                />

                <div className="mt-3 grid grid-cols-2 gap-3">
                  <NumberField
                    label="X Position (cm)"
                    value={selectedElement.x}
                    onChange={(value) => updateElement("x", value)}
                  />

                  <NumberField
                    label="Y Position (cm)"
                    value={selectedElement.y}
                    onChange={(value) => updateElement("y", value)}
                  />

                  <NumberField
                    label="Width (cm)"
                    value={selectedElement.width || 8}
                    onChange={(value) => updateElement("width", value)}
                  />

                  <NumberField
                    label="Font Size"
                    value={selectedElement.fontSize || 10}
                    onChange={(value) => updateElement("fontSize", value)}
                  />
                </div>

                <div className="mt-6 space-y-3">
                  {(selectedElement.columns || []).map((column) => (
                    <div
                      key={column.id}
                      className="rounded-xl border border-gray-200 bg-slate-50 p-3 shadow-sm"
                    >
                      <div className="mb-3 flex items-center justify-between">
                        <p className="text-sm font-semibold text-slate-600">
                          {isRTL ? t(column.header) : column.header}
                        </p>

                        <button
                          type="button"
                          onClick={() => removeTableColumn(column.id)}
                          className="text-red-500"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>

                      <InputField
                        label="Header"
                        value={column.header}
                        onChange={(value) =>
                          updateTableColumn(column.id, "header", value)
                        }
                      />

                      <div className="mt-3">
                        <InputField
                          label="Binding"
                          value={column.binding}
                          onChange={(value) =>
                            updateTableColumn(column.id, "binding", value)
                          }
                        />
                      </div>

                      <div className="mt-3 grid grid-cols-2 gap-3">
                        <NumberField
                          label="Offset X"
                          value={column.offsetX}
                          onChange={(value) =>
                            updateTableColumn(column.id, "offsetX", value)
                          }
                        />

                        <NumberField
                          label="Width"
                          value={column.width}
                          onChange={(value) =>
                            updateTableColumn(column.id, "width", value)
                          }
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={addTableColumn}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg border border-[#0073c8] py-2.5 text-sm font-semibold text-[#0073c8] hover:bg-blue-50"
                >
                  <Plus size={16} />
                  {t("Add Column")}
                </button>
              </section>
            )}

            {selectedElement && selectedElement.type !== "table" && (
              <section>
                <h3 className="mb-3 flex items-center justify-between text-xs font-bold uppercase text-slate-500">
                  {t("Content & Placement")}
                  <button
                    type="button"
                    onClick={removeSelected}
                    className="text-red-500"
                  >
                    <Trash2 size={16} />
                  </button>
                </h3>

                <p className="mb-3 text-xs font-semibold text-slate-400">
                  {selectedElement.type.toUpperCase()}: {selectedElement.id}
                </p>

                <InputField
                  label="Data Binding"
                  value={selectedElement.binding || ""}
                  placeholder="e.g. details.invoiceNo"
                  onChange={(value) => updateElement("binding", value)}
                />

                <div className="mt-4">
                  <InputField
                    label="Display Label"
                    value={selectedElement.label}
                    onChange={(value) => updateElement("label", value)}
                  />
                </div>

                <div className="mt-4">
                  <InputField
                    label="Secondary Label"
                    value={selectedElement.secondaryLabel || ""}
                    onChange={(value) => updateElement("secondaryLabel", value)}
                  />
                </div>

                <div className="mt-3 grid grid-cols-2 gap-3">
                  <NumberField
                    label="X Position (cm)"
                    value={selectedElement.x}
                    onChange={(value) => updateElement("x", value)}
                  />

                  <NumberField
                    label="Y Position (cm)"
                    value={selectedElement.y}
                    onChange={(value) => updateElement("y", value)}
                  />

                  <NumberField
                    label="Width (cm)"
                    value={selectedElement.width || 1}
                    onChange={(value) => updateElement("width", value)}
                  />

                  <NumberField
                    label="Font Size"
                    value={selectedElement.fontSize || 8}
                    onChange={(value) => updateElement("fontSize", value)}
                  />
                </div>

                <div className="mt-3 grid grid-cols-2 gap-3">
                  <SelectField
                    label="Align"
                    value={selectedElement.align || "left"}
                    options={["left", "center", "right"]}
                    onChange={(value) =>
                      updateElement(
                        "align",
                        value as "left" | "center" | "right",
                      )
                    }
                  />

                  <ToggleField
                    label="Bold"
                    checked={Boolean(selectedElement.bold)}
                    onChange={() =>
                      updateElement("bold", !selectedElement.bold)
                    }
                  />
                </div>
              </section>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

function InputField({
  label,
  value,
  placeholder,
  onChange,
}: {
  label: string;
  value: string;
  placeholder?: string;
  onChange: (value: string) => void;
}) {
  const { t, isRTL } = useLanguage();

  return (
    <label className="block">
      <span className="mb-1.5 block text-[11px] font-medium text-slate-500">
        {t(label)}
      </span>

      <input
        value={isRTL ? t(value) : value}
        placeholder={placeholder ? t(placeholder) : undefined}
        onChange={(event) => onChange(event.target.value)}
        className="h-10 w-full rounded-lg border border-gray-300 px-3 text-sm outline-none focus:border-[#0073c8]"
      />
    </label>
  );
}

function NumberField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  const { t } = useLanguage();

  return (
    <label className="block">
      <span className="mb-1.5 block text-[11px] font-medium text-slate-500">
        {t(label)}
      </span>

      <input
        type="number"
        step="0.1"
        value={value}
        onChange={(event) => {
          const nextValue = Number(event.target.value);

          if (Number.isFinite(nextValue)) {
            onChange(nextValue);
          }
        }}
        className="h-10 w-full rounded-lg border border-gray-300 px-3 text-sm outline-none focus:border-[#0073c8]"
      />
    </label>
  );
}

function SelectField({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  const { t } = useLanguage();

  return (
    <label className="block">
      <span className="mb-1.5 block text-[11px] font-medium text-slate-500">
        {t(label)}
      </span>

      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm outline-none focus:border-[#0073c8]"
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {t(option)}
          </option>
        ))}
      </select>
    </label>
  );
}

function ToggleField({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: () => void;
}) {
  const { t } = useLanguage();

  return (
    <button
      type="button"
      onClick={onChange}
      className="flex h-10 w-full items-center justify-between rounded-lg border border-gray-300 px-3"
    >
      <span className="text-[11px] font-medium text-slate-500">
        {t(label)}
      </span>
      <span
        className={
          checked ? "text-sm font-bold text-green-600" : "text-sm text-gray-400"
        }
      >
        {checked ? t("ON") : t("OFF")}
      </span>
    </button>
  );
}
