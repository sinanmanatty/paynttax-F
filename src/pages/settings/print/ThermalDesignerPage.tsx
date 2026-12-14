import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  ArrowLeft,
  ChevronDown,
  Eye,
  Grid3X3,
  Image,
  LayoutList,
  Minus,
  Plus,
  QrCode,
  Save,
  SlidersHorizontal,
  Table2,
  Trash2,
  Type,
  X,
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
import ThermalReceiptPreview from "../../../components/print/templates/thermal/ThermalReceiptPreview";
import { useSamplePrintDocument } from "../../../utils/printSampleData";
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
        { id: "sl", header: "SL", binding: "sl", offsetX: 0.2, width: 0.6 },
        {
          id: "desc",
          header: "Description",
          binding: "description",
          offsetX: 0.8,
          width: 2.5,
        },
        { id: "qty", header: "Qty", binding: "qty", offsetX: 3.3, width: 0.8 },
        {
          id: "rate",
          header: "Rate",
          binding: "rate",
          offsetX: 4.1,
          width: 1.7,
        },
        {
          id: "total",
          header: "Total",
          binding: "netAmount",
          offsetX: 5.8,
          width: 1.8,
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
      // Bound, not fixed text: prints the tenant's tax name and the
      // document's rate (only when single), e.g. "GST (18%):".
      label: "DETAILS.TAXLABEL",
      binding: "details.taxLabel",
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

// Display-only friendly names for known element ids. Editing here never
// touches the persisted `label`/`binding` fields — this is purely how the
// Layers panel and inspector header present them. Unknown/custom elements
// fall back to prettifyLabel() below, or the raw label if it isn't a
// binding-shaped string.
const FRIENDLY_LABELS: Record<string, string> = {
  logo: "Logo",
  "company-name": "Company Name",
  "company-local": "Local Company Name",
  address: "Address",
  phone: "Phone",
  tax: "Tax Number",
  "invoice-no": "Invoice Number",
  date: "Sale Date",
  customer: "Customer Name",
  "items-table": "Items Table",
  gross: "Gross Total",
  vat: "VAT Amount",
  net: "Net Amount",
  "qr-zatca": "ZATCA QR Code",
};

function prettifyLabel(raw: string): string {
  if (!raw) return raw;
  // Only reshape strings that actually look like a raw BINDING.PATH key —
  // anything else (plain labels like "Invoice No:") is shown as-is.
  if (!/^[A-Z0-9_]+(\.[A-Z0-9_]+)+$/.test(raw)) return raw;
  const last = raw.split(".").pop() || raw;
  return last.charAt(0) + last.slice(1).toLowerCase();
}

function friendlyLabel(element: ThermalElement): string {
  return FRIENDLY_LABELS[element.id] || prettifyLabel(element.label);
}

function friendlyBindingHint(binding: string): string {
  if (!binding) return "";
  return binding
    .split(".")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" > ");
}

function elementIcon(type: ElementType, size = 15) {
  if (type === "image") return <Image size={size} />;
  if (type === "qr") return <QrCode size={size} />;
  if (type === "table") return <Table2 size={size} />;
  if (type === "line") return <Minus size={size} />;
  return <Type size={size} />;
}

const ADD_ELEMENT_TYPES: { type: ElementType; label: string }[] = [
  { type: "text", label: "Text" },
  { type: "image", label: "Image / Logo" },
  { type: "line", label: "Line" },
  { type: "table", label: "Table" },
  { type: "qr", label: "QR Code" },
];

function PropertyGroup({
  title,
  defaultOpen = true,
  children,
}: {
  title: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(defaultOpen);

  return (
    <section className="overflow-hidden rounded-lg border border-gray-200 bg-white">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        className={`flex h-9 w-full items-center justify-between px-3 text-left ${
          open ? "border-b border-gray-100" : ""
        }`}
      >
        <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
          {t(title)}
        </span>
        <ChevronDown
          size={14}
          className={`text-slate-400 transition ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && <div className="space-y-3 p-3">{children}</div>}
    </section>
  );
}

export default function ThermalDesignerPage() {
  const navigate = useNavigate();
  const { t, isRTL } = useLanguage();
  const { settings: printSettings, updateSetting: updatePrintSetting } =
    usePrintSettings();
  const [searchParams] = useSearchParams();
  const sampleDocument = useSamplePrintDocument();
  const editingTemplateId = Number(searchParams.get("templateId"));
  const isEditingTemplate =
    Number.isFinite(editingTemplateId) && editingTemplateId > 0;
  const hydrated = useRef(!isEditingTemplate);
  const canvasPaneRef = useRef<HTMLDivElement>(null);

  const [template, setTemplate] = useState<ThermalTemplateState>(() =>
    isEditingTemplate ? defaultTemplate : loadTemplate(),
  );
  const [selectedId, setSelectedId] = useState("items-table");
  const [mode, setMode] = useState<"design" | "preview">("design");
  // Preview must show only the receipt itself — no selection border, no
  // element-type icon, no click affordance. The canvas below is shared
  // between Design and Preview (same elements, same layout math), so
  // every editor-only visual is gated on this flag rather than on a
  // second render path. Template data/coordinates/labels are untouched.
  const isDesignMode = mode === "design";
  const [zoom, setZoom] = useState(100);
  const [saveStatus, setSaveStatus] = useState<
    "idle" | "saving" | "saved" | "error"
  >("idle");
  const [loadedTemplate, setLoadedTemplate] =
    useState<PrintTemplateRecord | null>(null);
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [mobileLayersOpen, setMobileLayersOpen] = useState(false);
  const [mobilePropsOpen, setMobilePropsOpen] = useState(false);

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

  // Generalized element creation — same mechanism/shape as the previous
  // text-only addTextElement(), extended to every element type that
  // already exists in this editor. No new element type was invented.
  const addElement = (type: ElementType) => {
    const id = `${type}-${Date.now()}`;
    let newElement: ThermalElement;

    if (type === "image") {
      newElement = { id, type, label: "New Image", x: 0.5, y: 1, width: 2, height: 1 };
    } else if (type === "qr") {
      newElement = { id, type, label: "New QR", x: 0.5, y: 1, width: 2, height: 2 };
    } else if (type === "line") {
      newElement = { id, type, label: "line", x: 0.25, y: 1, width: 7.5 };
    } else if (type === "table") {
      newElement = {
        id,
        type,
        label: "New Table",
        binding: "items",
        x: 0,
        y: 1,
        width: 8,
        height: 1,
        fontSize: 10,
        bold: true,
        columns: [],
      };
    } else {
      newElement = { id, type: "text", label: "New Text", x: 0.5, y: 1, width: 4, fontSize: 8 };
    }

    setTemplate((prev) => ({
      ...prev,
      elements: [...prev.elements, newElement],
    }));

    setSelectedId(id);
    setAddMenuOpen(false);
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

  // Editor-viewport-only zoom-to-fit. Uses the receipt's already-known
  // natural pixel width (widthCm * SCALE) against the canvas pane's
  // current clientWidth — never touches template.widthCm/heightCm.
  const zoomFit = () => {
    const paneEl = canvasPaneRef.current;
    if (!paneEl) return;

    const naturalWidth = template.widthCm * SCALE;
    if (!naturalWidth) return;

    const available = paneEl.clientWidth - 64;
    const next = Math.min(
      150,
      Math.max(70, Math.round((available / naturalWidth) * 100)),
    );

    setZoom(next);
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
        const modeTemplates = {
          ...printSettings.modeTemplates,
          thermal: selectedTemplate,
        };
        updatePrintSetting("modeTemplates", modeTemplates);

        return savePrintSettings({
          print_mode: "thermal",
          regular_settings: {
            global_settings: {
              ...printSettings,
              printMode: "thermal",
              modeTemplates,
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

  const receiptDimensionLabel = `${Math.round(template.widthCm * 10)}mm × ${Math.round(
    template.heightCm * 10,
  )}mm`;

  // ---- Shared panel bodies (rendered once for desktop, once inside the
  // mobile drawer — same markup/handlers either way) ----

  const layersPanelBody = (
    <>
      <div className="flex items-center justify-between border-b border-gray-100 px-3 py-3">
        <h2 className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
          {t("Layers")}
        </h2>

        <div className="relative">
          <button
            type="button"
            onClick={() => setAddMenuOpen((open) => !open)}
            className="flex items-center gap-1 rounded-md border border-[#0073c8] px-2 py-1 text-[11px] font-semibold text-[#0073c8] hover:bg-blue-50"
          >
            <Plus size={13} />
            {t("Add")}
          </button>

          {addMenuOpen && (
            <>
              <button
                type="button"
                aria-label={t("Close menu backdrop")}
                className="fixed inset-0 z-40 cursor-default"
                onClick={() => setAddMenuOpen(false)}
              />
              <div className="absolute right-0 top-full z-50 mt-1 w-44 overflow-hidden rounded-lg border border-gray-200 bg-white py-1 shadow-lg">
                {ADD_ELEMENT_TYPES.map((item) => (
                  <button
                    key={item.type}
                    type="button"
                    onClick={() => addElement(item.type)}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-slate-600 hover:bg-slate-50"
                  >
                    {elementIcon(item.type)}
                    {t(item.label)}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      <div className="flex-1 space-y-0.5 overflow-auto p-2">
        {template.elements.map((element) => {
          const active = element.id === selectedId;

          return (
            <button
              key={element.id}
              type="button"
              onClick={() => setSelectedId(element.id)}
              className={`flex w-full items-center gap-2 rounded-md px-2 py-2 text-left ${
                active
                  ? "bg-[#eaf4fd] text-[#0073c8] ring-1 ring-[#0073c8]/30"
                  : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <span
                className={`shrink-0 ${active ? "text-[#0073c8]" : "text-slate-400"}`}
              >
                {elementIcon(element.type)}
              </span>

              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12.5px] font-semibold leading-tight">
                  {friendlyLabel(element)}
                </span>
                {element.binding && (
                  <span className="block truncate text-[10px] font-normal leading-tight text-slate-400">
                    {element.binding}
                  </span>
                )}
              </span>
            </button>
          );
        })}

        <button
          type="button"
          className="mt-3 flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-[12px] font-semibold text-slate-400 hover:bg-slate-50"
        >
          <Grid3X3 size={15} />
          {t("Load Preset")}
        </button>
      </div>
    </>
  );

  const tableColumnsEditor = selectedElement && selectedElement.type === "table" && (
    <PropertyGroup title="Table Columns">
      <div className="overflow-hidden rounded-lg border border-gray-200">
        <div className="grid grid-cols-[1fr_1fr_52px_52px_26px] gap-1 border-b border-gray-100 bg-slate-50 px-2 py-1.5 text-[9px] font-bold uppercase tracking-wide text-slate-400">
          <span>{t("Header")}</span>
          <span>{t("Binding")}</span>
          <span>{t("Off. X")}</span>
          <span>{t("Width")}</span>
          <span />
        </div>

        <div className="divide-y divide-gray-100">
          {(selectedElement.columns || []).map((column) => (
            <div
              key={column.id}
              className="grid grid-cols-[1fr_1fr_52px_52px_26px] items-center gap-1 px-2 py-1.5"
            >
              <input
                value={isRTL ? t(column.header) : column.header}
                onChange={(event) =>
                  updateTableColumn(column.id, "header", event.target.value)
                }
                className="h-8 min-w-0 rounded border border-gray-200 px-1.5 text-[11.5px] outline-none focus:border-[#0073c8]"
              />

              <input
                value={column.binding}
                onChange={(event) =>
                  updateTableColumn(column.id, "binding", event.target.value)
                }
                className="h-8 min-w-0 rounded border border-gray-200 px-1.5 text-[11.5px] outline-none focus:border-[#0073c8]"
              />

              <input
                type="number"
                step="0.1"
                value={column.offsetX}
                onChange={(event) => {
                  const next = Number(event.target.value);
                  if (Number.isFinite(next)) {
                    updateTableColumn(column.id, "offsetX", next);
                  }
                }}
                className="h-8 w-full min-w-0 rounded border border-gray-200 px-1 text-[11.5px] outline-none focus:border-[#0073c8]"
              />

              <input
                type="number"
                step="0.1"
                value={column.width}
                onChange={(event) => {
                  const next = Number(event.target.value);
                  if (Number.isFinite(next)) {
                    updateTableColumn(column.id, "width", next);
                  }
                }}
                className="h-8 w-full min-w-0 rounded border border-gray-200 px-1 text-[11.5px] outline-none focus:border-[#0073c8]"
              />

              <button
                type="button"
                onClick={() => removeTableColumn(column.id)}
                className="flex h-8 w-6 items-center justify-center text-red-400 hover:text-red-600"
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={addTableColumn}
        className="flex w-full items-center justify-center gap-1.5 rounded-md border border-[#0073c8] py-2 text-[12px] font-semibold text-[#0073c8] hover:bg-blue-50"
      >
        <Plus size={14} />
        {t("Add Column")}
      </button>
    </PropertyGroup>
  );

  const propertiesPanelBody = (
    <>
      <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3">
        {selectedElement ? (
          <>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold text-slate-800">
                {friendlyLabel(selectedElement)}
              </p>
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                {selectedElement.type}
              </p>
            </div>

            <button
              type="button"
              onClick={removeSelected}
              title={t("Delete element")}
              aria-label={t("Delete element")}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-red-400 hover:bg-red-50 hover:text-red-600"
            >
              <Trash2 size={16} />
            </button>
          </>
        ) : (
          <p className="text-[13px] font-semibold text-slate-800">
            {t("Template Settings")}
          </p>
        )}
      </div>

      <div className="space-y-3 p-3">
        {!selectedElement && (
          <PropertyGroup title="Template Settings">
            <InputField
              label="Template Name"
              value={template.name}
              onChange={(value) => updateTemplate("name", value)}
            />

            <div className="grid grid-cols-2 gap-2">
              <NumberField
                label="Receipt Width (cm)"
                value={template.widthCm}
                onChange={(value) => updateTemplate("widthCm", value)}
              />

              <NumberField
                label="Receipt Height (cm)"
                value={template.heightCm}
                onChange={(value) => updateTemplate("heightCm", value)}
              />
            </div>
          </PropertyGroup>
        )}

        {selectedElement && (
          <>
            <PropertyGroup title="Content">
              <InputField
                label="Display Label"
                value={selectedElement.label}
                onChange={(value) => updateElement("label", value)}
              />

              {selectedElement.type !== "table" && (
                <InputField
                  label="Secondary Label"
                  value={selectedElement.secondaryLabel || ""}
                  onChange={(value) =>
                    updateElement("secondaryLabel", value)
                  }
                />
              )}
            </PropertyGroup>

            {selectedElement.type !== "table" && (
              <PropertyGroup title="Data / Binding" defaultOpen={false}>
                <InputField
                  label="Data Binding"
                  value={selectedElement.binding || ""}
                  placeholder="e.g. details.invoiceNo"
                  onChange={(value) => updateElement("binding", value)}
                />
                {selectedElement.binding && (
                  <p className="text-[10.5px] text-slate-400">
                    {friendlyBindingHint(selectedElement.binding)}
                  </p>
                )}
              </PropertyGroup>
            )}

            <PropertyGroup title="Position">
              <div className="grid grid-cols-2 gap-2">
                <NumberField
                  label="X (cm)"
                  value={selectedElement.x}
                  onChange={(value) => updateElement("x", value)}
                />
                <NumberField
                  label="Y (cm)"
                  value={selectedElement.y}
                  onChange={(value) => updateElement("y", value)}
                />
              </div>
            </PropertyGroup>

            <PropertyGroup title="Size">
              <NumberField
                label="Width (cm)"
                value={
                  selectedElement.width ||
                  (selectedElement.type === "table" ? 8 : 1)
                }
                onChange={(value) => updateElement("width", value)}
              />
            </PropertyGroup>

            <PropertyGroup title="Typography">
              <NumberField
                label="Font Size"
                value={
                  selectedElement.fontSize ||
                  (selectedElement.type === "table" ? 10 : 8)
                }
                onChange={(value) => updateElement("fontSize", value)}
              />

              {selectedElement.type !== "table" && (
                <div className="grid grid-cols-2 gap-2">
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
              )}
            </PropertyGroup>

            {tableColumnsEditor}
          </>
        )}
      </div>
    </>
  );

  return (
    <div
      className="h-screen overflow-hidden bg-[#f4f7fb] text-[#061b44]"
      dir={isRTL ? "rtl" : "ltr"}
    >
      <header className="flex h-16 items-center justify-between gap-2 border-b border-gray-200 bg-white px-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-1.5 overflow-hidden sm:gap-2">
          <button
            type="button"
            onClick={() => navigate("/settings/print")}
            aria-label={t("Print Settings")}
            className="flex shrink-0 items-center gap-1 rounded p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-[#0073c8]"
          >
            <ArrowLeft size={17} />
            <span className="hidden text-[13px] font-medium sm:inline">
              {t("Print Settings")}
            </span>
          </button>

          <span className="hidden shrink-0 text-slate-300 sm:inline">/</span>

          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
              {t("Thermal Studio")}
            </p>
            <p className="truncate text-[13px] font-semibold text-slate-800">
              {isRTL ? t(template.name) : template.name}
            </p>
          </div>
        </div>

        <div className="hidden shrink-0 items-center gap-1.5 md:flex">
          <div className="flex items-center overflow-hidden rounded-full border border-gray-200 bg-slate-100">
            <button
              type="button"
              onClick={() => setZoom((prev) => Math.max(70, prev - 10))}
              aria-label={t("Zoom out")}
              className="px-2.5 py-1.5 text-slate-500 hover:bg-white"
            >
              <ZoomOut size={15} />
            </button>

            <span className="px-2 text-[12px] font-bold">{zoom}%</span>

            <button
              type="button"
              onClick={() => setZoom((prev) => Math.min(150, prev + 10))}
              aria-label={t("Zoom in")}
              className="px-2.5 py-1.5 text-slate-500 hover:bg-white"
            >
              <ZoomIn size={15} />
            </button>

            <button
              type="button"
              onClick={zoomFit}
              className="border-l border-gray-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-500 hover:bg-white"
            >
              {t("Fit")}
            </button>

            <button
              title={t("Grid")}
              className="border-l border-gray-200 px-2.5 py-1.5 text-blue-600"
            >
              <Grid3X3 size={16} />
            </button>

            <button title={t("Preview")} className="px-2.5 py-1.5 text-blue-600">
              <Eye size={16} />
            </button>
          </div>

          <button
            type="button"
            onClick={clearCanvas}
            className="rounded-md px-2 py-1.5 text-[11px] font-medium text-slate-400 hover:text-red-500"
          >
            {t("Clear")}
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
          {saveStatus !== "idle" && (
            <span
              className={`hidden text-[11px] font-semibold sm:inline ${
                saveStatus === "error" ? "text-red-600" : "text-slate-400"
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
              className={`h-9 px-2.5 text-[12px] font-semibold sm:px-4 sm:text-[13px] ${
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
              className={`h-9 px-2.5 text-[12px] font-semibold sm:px-4 sm:text-[13px] ${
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
            className="flex h-9 items-center gap-1.5 rounded-lg bg-[#0073c8] px-2.5 text-[12px] font-bold text-white hover:bg-[#005fa6] sm:px-5 sm:text-[13px]"
          >
            <Save size={15} />
            {t("Publish")}
          </button>
        </div>
      </header>

      <div className="grid h-[calc(100vh-64px)] grid-cols-1 overflow-hidden lg:grid-cols-[232px_minmax(0,1fr)_336px]">
        <aside className="hidden flex-col overflow-hidden border-r border-gray-200 bg-white lg:flex">
          {layersPanelBody}
        </aside>

        <main
          ref={canvasPaneRef}
          className="relative overflow-auto bg-[#e4e9f1] p-6 sm:p-10"
        >
          <div className="mx-auto mb-4 w-fit rounded-full border border-gray-200 bg-white px-3 py-1 text-[11px] font-semibold text-slate-500 shadow-sm">
            {receiptDimensionLabel} {t("Receipt")}
          </div>

          {mode === "preview" ? (
            // Preview renders through the SAME component real printing uses
            // (ThermalReceiptPreview + custom template), bound to clearly
            // labelled sample data - not the raw field keys.
            <div
              className="mx-auto w-fit origin-top"
              style={{ transform: `scale(${zoom / 100})` }}
            >
              <ThermalReceiptPreview
                printData={sampleDocument}
                customTemplate={template}
              />
              <p className="mt-2 text-center text-[11px] text-slate-500">
                {t("Sample data - not a real document")}
              </p>
            </div>
          ) : (
          <div
            className="mx-auto origin-top"
            style={{
              width: `${template.widthCm * SCALE}px`,
              minHeight: `${template.heightCm * SCALE}px`,
              transform: `scale(${zoom / 100})`,
            }}
          >
            <div
              className="relative bg-white shadow-lg"
              style={{
                width: `${template.widthCm * SCALE}px`,
                height: `${template.heightCm * SCALE}px`,
                backgroundImage:
                  mode === "design"
                    ? "radial-gradient(#e4e9f1 1px, transparent 1px)"
                    : "none",
                backgroundSize: "10px 10px",
              }}
            >
              {template.elements.map((element) => {
                // Selection/hover chrome and the click-to-select affordance
                // are editor-only — never show them in Preview, regardless
                // of which element was selected before switching modes.
                const active = isDesignMode && element.id === selectedId;
                const handleSelect = isDesignMode
                  ? () => setSelectedId(element.id)
                  : undefined;

                if (element.type === "line") {
                  return (
                    <button
                      key={element.id}
                      type="button"
                      tabIndex={isDesignMode ? 0 : -1}
                      onClick={handleSelect}
                      className={`absolute border-t-2 ${
                        active ? "border-blue-500" : "border-black"
                      } ${isDesignMode ? "" : "pointer-events-none"}`}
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
                      tabIndex={isDesignMode ? 0 : -1}
                      onClick={handleSelect}
                      className={`absolute flex flex-col items-center justify-center border bg-slate-50 text-slate-400 ${
                        active ? "border-blue-500" : "border-slate-200"
                      } ${isDesignMode ? "" : "pointer-events-none"}`}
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
                      tabIndex={isDesignMode ? 0 : -1}
                      onClick={handleSelect}
                      className={`absolute px-3 py-2 text-left font-bold ${
                        active
                          ? "border-2 border-blue-500 bg-blue-50 text-blue-700"
                          : "bg-slate-50 text-slate-600"
                      } ${isDesignMode ? "" : "pointer-events-none"}`}
                      style={{
                        left: `${element.x * SCALE}px`,
                        top: `${element.y * SCALE}px`,
                        width: `${(element.width || 8) * SCALE}px`,
                        fontSize: `${element.fontSize || 10}px`,
                      }}
                    >
                      {isDesignMode && (
                        <Table2 size={14} className="mr-2 inline align-[-2px]" />
                      )}
                      {isRTL ? t(element.label) : element.label}
                    </button>
                  );
                }

                return (
                  <button
                    key={element.id}
                    type="button"
                    tabIndex={isDesignMode ? 0 : -1}
                    onClick={handleSelect}
                    className={`absolute text-left ${
                      active ? "rounded bg-blue-600 px-2 py-1 text-white" : ""
                    } ${isDesignMode ? "" : "pointer-events-none"}`}
                    style={{
                      left: `${element.x * SCALE}px`,
                      top: `${element.y * SCALE}px`,
                      width: element.width
                        ? `${element.width * SCALE}px`
                        : undefined,
                      fontSize: `${element.fontSize || 8}px`,
                      fontWeight: element.bold ? 900 : 700, // same as the printed receipt
                      textAlign: element.align || "left",
                    }}
                  >
                    {isRTL ? t(element.label) : element.label}
                  </button>
                );
              })}
            </div>
          </div>
          )}
        </main>

        <aside className="hidden flex-col overflow-auto border-l border-gray-200 bg-white lg:flex">
          {propertiesPanelBody}
        </aside>
      </div>

      {/* Mobile / tablet: Layers and Properties collapse into drawers below `lg`. */}
      <div className="fixed inset-x-0 bottom-0 z-20 flex items-center justify-center gap-2 border-t border-gray-200 bg-white px-3 py-2 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileLayersOpen(true)}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-gray-200 py-2 text-[12px] font-semibold text-slate-600"
        >
          <LayoutList size={15} />
          {t("Layers")}
        </button>

        <button
          type="button"
          onClick={() => setMobilePropsOpen(true)}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-gray-200 py-2 text-[12px] font-semibold text-slate-600"
        >
          <SlidersHorizontal size={15} />
          {t("Properties")}
        </button>
      </div>

      {mobileLayersOpen && (
        <div className="fixed inset-0 z-30 lg:hidden">
          <button
            type="button"
            aria-label={t("Close panel backdrop")}
            className="absolute inset-0 bg-black/30"
            onClick={() => setMobileLayersOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 flex w-[85%] max-w-xs flex-col overflow-hidden bg-white shadow-xl">
            <div className="flex items-center justify-end border-b border-gray-100 px-2 py-1.5">
              <button
                type="button"
                onClick={() => setMobileLayersOpen(false)}
                aria-label={t("Close")}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>
            {layersPanelBody}
          </div>
        </div>
      )}

      {mobilePropsOpen && (
        <div className="fixed inset-0 z-30 lg:hidden">
          <button
            type="button"
            aria-label={t("Close panel backdrop")}
            className="absolute inset-0 bg-black/30"
            onClick={() => setMobilePropsOpen(false)}
          />
          <div className="absolute inset-y-0 right-0 flex w-[85%] max-w-xs flex-col overflow-auto bg-white shadow-xl">
            <div className="flex items-center justify-end px-2 py-1.5">
              <button
                type="button"
                onClick={() => setMobilePropsOpen(false)}
                aria-label={t("Close")}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>
            {propertiesPanelBody}
          </div>
        </div>
      )}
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
      <span className="mb-1 block text-[11px] font-medium text-slate-500">
        {t(label)}
      </span>

      <input
        value={isRTL ? t(value) : value}
        placeholder={placeholder ? t(placeholder) : undefined}
        onChange={(event) => onChange(event.target.value)}
        className="h-9 w-full rounded-lg border border-gray-300 px-3 text-[13px] outline-none focus:border-[#0073c8]"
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
      <span className="mb-1 block text-[11px] font-medium text-slate-500">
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
        className="h-9 w-full rounded-lg border border-gray-300 px-3 text-[13px] outline-none focus:border-[#0073c8]"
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
      <span className="mb-1 block text-[11px] font-medium text-slate-500">
        {t(label)}
      </span>

      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-9 w-full rounded-lg border border-gray-300 bg-white px-3 text-[13px] outline-none focus:border-[#0073c8]"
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
      className="flex h-9 w-full items-center justify-between rounded-lg border border-gray-300 px-3"
    >
      <span className="text-[11px] font-medium text-slate-500">
        {t(label)}
      </span>
      <span
        className={
          checked ? "text-[12px] font-bold text-green-600" : "text-[12px] text-gray-400"
        }
      >
        {checked ? t("ON") : t("OFF")}
      </span>
    </button>
  );
}
