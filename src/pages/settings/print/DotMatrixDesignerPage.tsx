import { type ReactNode, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ChevronDown,
  Copy,
  Download,
  FileText,
  Grid3X3,
  Image,
  LayoutList,
  MoreHorizontal,
  Plus,
  Save,
  Settings,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  DOT_MATRIX_DESIGNER_PX_PER_CM,
  designerPxAtZoom,
} from "../../../utils/dotMatrixGeometry";
import DotMatrixPrintPreview from "../../../components/print/templates/dotMatrix/DotMatrixPrintPreview";
import { useSamplePrintDocument } from "../../../utils/printSampleData";
import { DOT_MATRIX_DOCUMENT_FIELDS } from "../../../utils/dotMatrixFields";
import { fieldWidthAdvisory } from "../../../utils/dotMatrixFieldWidth";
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

type DotField = {
  id: string;
  label: string;
  kind?: "field" | "repeater";
  x: number;
  y: number;
  width: number;
  align?: "left" | "center" | "right";
};

type DotMatrixPageSettings = {
  name: string;
  paperWidth: number;
  paperHeight: number;
  fontPt: number;
  offsetX: number;
  offsetY: number;
  backgroundColor: string;
};

type DotMatrixDesignerState = {
  export_version: number;
  pageSettings: DotMatrixPageSettings;
  designerFields: DotField[];
  templateOptions: Record<string, boolean>;
};

const STORAGE_KEY = "dotMatrixDesignerTemplate";
const DOT_MATRIX_EXPORT_VERSION = 1;

const defaultPageSettings: DotMatrixPageSettings = {
  name: "Complete Invoice Tem",
  paperWidth: 24.2,
  paperHeight: 28,
  fontPt: 11,
  offsetX: 0,
  offsetY: 0,
  backgroundColor: "#ffffff",
};

const defaultFields: DotField[] = [
  {
    id: "customer",
    label: "CUSTOMER NAME",
    x: 24,
    y: 28,
    width: 130,
    align: "center",
  },
  {
    id: "invoice",
    label: "INVOICE NO",
    x: 62,
    y: 28,
    width: 88,
    align: "center",
  },
  { id: "date", label: "DATE", x: 62, y: 33, width: 52, align: "center" },
  {
    id: "salesman",
    label: "SALESMAN",
    x: 62,
    y: 38,
    width: 78,
    align: "center",
  },
  { id: "sl", label: "SL", x: 8, y: 49, width: 50, align: "center" },
  { id: "description", label: "DESCRIPTION", x: 13, y: 49, width: 340 },
  { id: "qty", label: "QTY", x: 54, y: 49, width: 70, align: "right" },
  { id: "rate", label: "RATE", x: 64, y: 49, width: 64, align: "right" },
  { id: "amount", label: "AMOUNT", x: 71, y: 49, width: 78, align: "right" },
  { id: "amount-in-words", label: "AMOUNT IN WORDS", x: 8, y: 86, width: 140 },
  { id: "narration", label: "NARRATION", x: 8, y: 90, width: 90 },
  {
    id: "sub-total",
    label: "SUB TOTAL",
    x: 66,
    y: 80,
    width: 86,
    align: "center",
  },
  {
    id: "discount",
    label: "DISCOUNT",
    x: 66,
    y: 84,
    width: 86,
    align: "center",
  },
  {
    id: "grand-total",
    label: "GRAND TOTAL",
    x: 66,
    y: 88,
    width: 104,
    align: "center",
  },
];

// Optional letterhead fields — deliberately NOT in defaultFields (dot
// matrix has historically targeted pre-printed letterhead stationery, so
// auto-adding these would print duplicate company info over paper that
// already has it). Offered here as an opt-in add so tenants on plain
// continuous paper can place their own letterhead. See matching cases in
// DotMatrixPrintPreview.tsx's resolveFieldValue.
const LETTERHEAD_FIELD_OPTIONS: Array<{ id: string; label: string }> = [
  { id: "company-name", label: "COMPANY NAME" },
  { id: "company-address", label: "COMPANY ADDRESS" },
  { id: "company-phone", label: "COMPANY PHONE" },
  { id: "company-trn", label: "COMPANY TRN" },
];

const templateOptionLabels = [
  "Enable Company Name",
  "Enable Tax",
  "Enable Ref No",
  "Enable Bank Details",
  "Enable Out Standing",
  "Is Terms And Condition",
  "Enable Seal",
  "Enable Sign",
  "Enable Product Code In Print",
  "Change Heading To Proforma",
  "Enable Free Quantity",
  "Enable Alias Name",
  "Enable Part Number",
  "Enable Receiver Signature",
  "Enable Invoice Time",
  "Enable Credit Period And Due Date",
  "Enable Delivery Details",
  "Enable Alternative Item Code In Print",
  "Enable Sale Order Details In Print",
  "Enable Purchase Order Details In Print",
  "Enable Adjustment Details In Print",
  "Enable Item Code In Print",
  "Enable Alternative Bar Code In Print",
  "Alternative Unit",
  "Alternative Item",
  "Item Barcode",
];

const defaultTemplateOptions = Object.fromEntries(
  templateOptionLabels.map((label) => [label, false]),
);

function parseFiniteNumber(value: string, fallback: number) {
  const nextValue = Number(value);

  return Number.isFinite(nextValue) ? nextValue : fallback;
}

function loadDesignerState(): DotMatrixDesignerState {
  const saved = localStorage.getItem(STORAGE_KEY);

  if (!saved) {
    return getDefaultDesignerState();
  }

  try {
    return normalizeDesignerState(
      JSON.parse(saved) as Partial<DotMatrixDesignerState>,
    );
  } catch {
    return getDefaultDesignerState();
  }
}

function getDefaultDesignerState(): DotMatrixDesignerState {
  return {
    export_version: DOT_MATRIX_EXPORT_VERSION,
    pageSettings: defaultPageSettings,
    designerFields: defaultFields,
    templateOptions: defaultTemplateOptions,
  };
}

function normalizeDesignerState(
  state: Partial<DotMatrixDesignerState> | null | undefined,
): DotMatrixDesignerState {
  const savedFields =
    state?.designerFields && state.designerFields.length > 0
      ? state.designerFields
      : defaultFields;
  const missingDefaultFields = defaultFields.filter(
    (defaultField) =>
      !savedFields.some((savedField) => savedField.id === defaultField.id),
  );

  return {
    export_version: DOT_MATRIX_EXPORT_VERSION,
    pageSettings: {
      ...defaultPageSettings,
      ...state?.pageSettings,
    },
    designerFields: [...savedFields, ...missingDefaultFields],
    templateOptions: {
      ...defaultTemplateOptions,
      ...state?.templateOptions,
    },
  };
}

// Display-only: "CUSTOMER NAME" -> "Customer Name". Never touches the
// persisted `label` value itself — used only for the Layers-panel rows and
// the inspector header title.
function titleCase(label: string): string {
  return label
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function PropertyGroup({
  title,
  defaultOpen = true,
  icon,
  children,
}: {
  title: string;
  defaultOpen?: boolean;
  icon?: ReactNode;
  children: ReactNode;
}) {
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
        <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">
          {icon}
          {title}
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

export default function DotMatrixDesignerPage() {
  const navigate = useNavigate();
  const sampleDocument = useSamplePrintDocument();
  const { settings: printSettings, updateSetting: updatePrintSetting } =
    usePrintSettings();
  const [searchParams] = useSearchParams();
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const backgroundInputRef = useRef<HTMLInputElement | null>(null);

  const savedState = loadDesignerState();
  const templateIdParam = searchParams.get("templateId");
  const editingTemplateId = templateIdParam ? Number(templateIdParam) : 0;
  const isEditingTemplate =
    Number.isFinite(editingTemplateId) && editingTemplateId > 0;
  const hydrated = useRef(!isEditingTemplate);
  const initialState = isEditingTemplate
    ? {
        pageSettings: defaultPageSettings,
        designerFields: defaultFields,
        templateOptions: defaultTemplateOptions,
      }
    : savedState;

  const [pageSettings, setPageSettings] = useState<DotMatrixPageSettings>(
    initialState.pageSettings,
  );
  const [designerFields, setDesignerFields] = useState<DotField[]>(
    initialState.designerFields,
  );
  const [templateOptions, setTemplateOptions] = useState<
    Record<string, boolean>
  >(initialState.templateOptions);
  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(null);
  const [gridEnabled, setGridEnabled] = useState(true);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [zoom, setZoom] = useState(88);
  const [saveMessage, setSaveMessage] = useState("");
  const [previewOpen, setPreviewOpen] = useState(false);
  const [loadedTemplate, setLoadedTemplate] =
    useState<PrintTemplateRecord | null>(null);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [mobileElementsOpen, setMobileElementsOpen] = useState(false);
  const [mobilePropsOpen, setMobilePropsOpen] = useState(false);

  useEffect(() => {
    document.body.style.overflow = previewOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [previewOpen]);

  const [dragState, setDragState] = useState<{
    fieldId: string;
    offsetX: number;
    offsetY: number;
  } | null>(null);

  const selectedField =
    designerFields.find((field) => field.id === selectedFieldId) || null;

  useEffect(() => {
    if (!isEditingTemplate) return;

    getPrintTemplate(editingTemplateId)
      .then((response) => {
        setLoadedTemplate(response.data.data);
        const template = normalizeDesignerState(
          response.data.data.settings as Partial<DotMatrixDesignerState>,
        );

        setPageSettings(template.pageSettings);
        setDesignerFields(template.designerFields);
        setTemplateOptions(template.templateOptions);
        setSelectedFieldId(null);
      })
      .catch(() => {
        showToast("Template load failed");
      })
      .finally(() => {
        hydrated.current = true;
      });
  }, [editingTemplateId, isEditingTemplate]);

  useEffect(() => {
    if (!hydrated.current) return;

    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        export_version: DOT_MATRIX_EXPORT_VERSION,
        pageSettings,
        designerFields,
        templateOptions,
      }),
    );
  }, [designerFields, pageSettings, templateOptions]);

  const updatePageSetting = <K extends keyof DotMatrixPageSettings>(
    key: K,
    value: DotMatrixPageSettings[K],
  ) => {
    setPageSettings((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const updateSelectedField = <K extends keyof DotField>(
    key: K,
    value: DotField[K],
  ) => {
    if (!selectedFieldId) return;

    setDesignerFields((prev) =>
      prev.map((field) =>
        field.id === selectedFieldId ? { ...field, [key]: value } : field,
      ),
    );
  };

  const snapValue = (value: number) =>
    snapEnabled ? Math.round(value) : value;

  const showToast = (message: string) => {
    setSaveMessage(message);
    window.setTimeout(() => setSaveMessage(""), 1200);
  };

  const handleSave = () => {
    const templateState = {
      export_version: DOT_MATRIX_EXPORT_VERSION,
      pageSettings,
      designerFields,
      templateOptions,
    };

    localStorage.setItem(STORAGE_KEY, JSON.stringify(templateState));

    setSaveMessage("Saving...");

    const payload = {
      template_name: pageSettings.name || "Custom Dot Matrix Template",
      print_type: loadedTemplate?.print_type || "sales_invoice",
      print_mode: loadedTemplate?.print_mode || "dot_matrix",
      selected_template:
        loadedTemplate?.selected_template || "dot_matrix_custom",
      settings: templateState as unknown as Record<string, unknown>,
      is_default: loadedTemplate?.is_default ?? false,
    };

    const saveTemplate =
      Number.isFinite(editingTemplateId) && editingTemplateId > 0
        ? updatePrintTemplate(editingTemplateId, {
            ...payload,
            note: "Dot matrix template edited",
          })
        : createPrintTemplate(payload);

    saveTemplate
      .then((templateResponse) => {
        const selectedTemplate =
          `custom:dot_matrix:${templateResponse.data.data.id}` as SelectedPrintTemplate;

        localStorage.setItem("dotMatrixTemplate", selectedTemplate as string);
        updatePrintSetting("printMode", "dot_matrix");
        const modeTemplates = {
          ...printSettings.modeTemplates,
          dot_matrix: selectedTemplate,
        };
        updatePrintSetting("modeTemplates", modeTemplates);

        return savePrintSettings({
          print_mode: "dot_matrix",
          dot_matrix_settings: {
            dot_matrix_designer: templateState as unknown as Record<
              string,
              unknown
            >,
          },
          regular_settings: {
            global_settings: {
              ...printSettings,
              printMode: "dot_matrix",
              modeTemplates,
            } as unknown as Record<string, unknown>,
          },
        });
      })
      .then(() => {
        localStorage.removeItem(STORAGE_KEY);
        navigate("/settings/print/dot-matrix-templates", {
          state: {
            toast:
              Number.isFinite(editingTemplateId) && editingTemplateId > 0
                ? "Template updated"
                : "Successfully saved",
          },
        });
      })
      .catch(() => {
        showToast("Save failed");
      });
  };

  const handleNew = () => {
    setPageSettings(defaultPageSettings);
    setDesignerFields(defaultFields);
    setTemplateOptions(defaultTemplateOptions);
    setSelectedFieldId(null);
    localStorage.removeItem(STORAGE_KEY);
    showToast("New template");
  };

  const handleAddField = () => {
    const id = `field-${Date.now()}`;

    const nextField: DotField = {
      id,
      label: "NEW FIELD",
      x: 35,
      y: 58,
      width: 110,
      align: "left",
    };

    setDesignerFields((prev) => [...prev, nextField]);
    setSelectedFieldId(id);
    setAddMenuOpen(false);
  };

  const handleAddLetterheadField = (fieldId: string) => {
    if (!fieldId) return;

    const option = LETTERHEAD_FIELD_OPTIONS.find((o) => o.id === fieldId);
    if (!option) return;

    // Already placed once — reselecting just re-selects it instead of
    // stacking a duplicate at the same default spot.
    const existing = designerFields.find((field) => field.id === option.id);
    if (existing) {
      setSelectedFieldId(existing.id);
      return;
    }

    // Stack new letterhead fields down the top-left corner, one row per
    // existing letterhead field already placed — clear of the default
    // fields, which all start at y:28 or below.
    const placedCount = designerFields.filter((field) =>
      LETTERHEAD_FIELD_OPTIONS.some((o) => o.id === field.id),
    ).length;

    const nextField: DotField = {
      id: option.id,
      label: option.label,
      x: 8,
      y: 6 + placedCount * 4,
      width: 200,
      align: "left",
    };

    setDesignerFields((prev) => [...prev, nextField]);
    setSelectedFieldId(option.id);
  };

  const handleAddDocumentField = (fieldId: string) => {
    const option = DOT_MATRIX_DOCUMENT_FIELDS.find((o) => o.id === fieldId);
    if (!option) return;

    // One placement per document field; reselecting just selects it.
    const existing = designerFields.find((field) => field.id === option.id);
    if (existing) {
      setSelectedFieldId(existing.id);
      return;
    }

    const placedCount = designerFields.filter((field) =>
      DOT_MATRIX_DOCUMENT_FIELDS.some((o) => o.id === field.id),
    ).length;

    const nextField: DotField = {
      id: option.id,
      label: option.label,
      x: 8,
      y: 12 + (placedCount % 5) * 3,
      width: option.width,
      align: option.align,
    };

    setDesignerFields((prev) => [...prev, nextField]);
    setSelectedFieldId(option.id);
  };

  const handleAddRepeater = () => {
    const id = `repeater-${Date.now()}`;

    const nextField: DotField = {
      id,
      kind: "repeater",
      label: "ITEM REPEATER",
      x: 8,
      y: 56,
      width: 520,
      align: "left",
    };

    setDesignerFields((prev) => [...prev, nextField]);
    setSelectedFieldId(id);
    setAddMenuOpen(false);
  };

  const handleDeleteSelected = () => {
    if (!selectedFieldId) return;

    setDesignerFields((prev) =>
      prev.filter((field) => field.id !== selectedFieldId),
    );
    setSelectedFieldId(null);
  };

  const moveFieldFromPointer = (
    event: React.PointerEvent<HTMLDivElement>,
    fieldId: string,
    offsetX: number,
    offsetY: number,
  ) => {
    const canvas = canvasRef.current;

    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left - offsetX) / rect.width) * 100;
    const y = ((event.clientY - rect.top - offsetY) / rect.height) * 100;

    setDesignerFields((prev) =>
      prev.map((field) =>
        field.id === fieldId
          ? {
              ...field,
              x: Math.max(0, Math.min(100, snapValue(x))),
              y: Math.max(0, Math.min(100, snapValue(y))),
            }
          : field,
      ),
    );
  };

  const handleFieldPointerDown = (
    event: React.PointerEvent<HTMLButtonElement>,
    field: DotField,
  ) => {
    const canvas = canvasRef.current;

    if (!canvas) return;

    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    setSelectedFieldId(field.id);

    const fieldRect = event.currentTarget.getBoundingClientRect();

    setDragState({
      fieldId: field.id,
      offsetX: event.clientX - fieldRect.left,
      offsetY: event.clientY - fieldRect.top,
    });

    moveFieldFromPointer(
      event as unknown as React.PointerEvent<HTMLDivElement>,
      field.id,
      event.clientX - fieldRect.left,
      event.clientY - fieldRect.top,
    );
  };

  const handleExport = () => {
    const data = JSON.stringify(
      {
        export_version: DOT_MATRIX_EXPORT_VERSION,
        pageSettings,
        designerFields,
        templateOptions,
      },
      null,
      2,
    );
    const blob = new Blob([data], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `${pageSettings.name || "dot-matrix-template"}.json`;
    link.click();
    URL.revokeObjectURL(url);
    showToast("Exported");
    setMoreMenuOpen(false);
  };

  const handleImport = (file: File | undefined) => {
    if (!file) return;

    const reader = new FileReader();

    reader.onload = () => {
      try {
        const parsed = JSON.parse(
          String(reader.result),
        ) as Partial<DotMatrixDesignerState>;

        if (parsed.export_version !== DOT_MATRIX_EXPORT_VERSION) {
          throw new Error("Unsupported dot matrix template version");
        }

        const importedTemplate = normalizeDesignerState(parsed);

        setPageSettings(importedTemplate.pageSettings);
        setDesignerFields(importedTemplate.designerFields);
        setTemplateOptions(importedTemplate.templateOptions);
        setSelectedFieldId(null);
        showToast("Imported");
      } catch {
        showToast("Import failed");
      }
    };

    reader.readAsText(file);
  };

  const paperSizeLabel = `${pageSettings.paperWidth} × ${pageSettings.paperHeight} cm`;

  // ---- Shared panel bodies (rendered once for desktop, once inside the
  // mobile drawer — same markup/handlers either way) ----

  const elementsPanelBody = (
    <>
      <div className="flex items-center justify-between border-b border-gray-100 px-3 py-3">
        <h2 className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
          Elements
        </h2>

        <div className="relative">
          <button
            type="button"
            onClick={() => setAddMenuOpen((open) => !open)}
            className="flex items-center gap-1 rounded-md border border-[#0072bc] px-2 py-1 text-[11px] font-semibold text-[#0072bc] hover:bg-blue-50"
          >
            <Plus size={13} />
            Add
          </button>

          {addMenuOpen && (
            <>
              <button
                type="button"
                aria-label="Close menu backdrop"
                className="fixed inset-0 z-40 cursor-default"
                onClick={() => setAddMenuOpen(false)}
              />
              <div className="absolute right-0 top-full z-50 mt-1 w-40 overflow-hidden rounded-lg border border-gray-200 bg-white py-1 shadow-lg">
                <button
                  type="button"
                  onClick={handleAddField}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-slate-600 hover:bg-slate-50"
                >
                  <FileText size={15} />
                  Field
                </button>
                <button
                  type="button"
                  onClick={handleAddRepeater}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-slate-600 hover:bg-slate-50"
                >
                  <Copy size={15} />
                  Repeater
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="border-b border-gray-100 px-3 py-2">
        <select
          value=""
          onChange={(event) => handleAddLetterheadField(event.target.value)}
          className="h-8 w-full rounded-md border border-gray-200 bg-white px-2 text-[11px] font-semibold text-slate-600 outline-none hover:bg-slate-50"
          title="Add an optional company letterhead field"
        >
          <option value="" disabled>
            + Letterhead field
          </option>
          {LETTERHEAD_FIELD_OPTIONS.map((option) => (
            <option key={option.id} value={option.id}>
              {titleCase(option.label)}
            </option>
          ))}
        </select>
      </div>

      <div className="border-b border-gray-100 px-3 py-2">
        <select
          value=""
          onChange={(event) => handleAddDocumentField(event.target.value)}
          className="h-8 w-full rounded-md border border-gray-200 bg-white px-2 text-[11px] font-semibold text-slate-600 outline-none hover:bg-slate-50"
          title="Add an optional document field; it prints blank when the document has no value"
        >
          <option value="" disabled>
            + Document field
          </option>
          {DOT_MATRIX_DOCUMENT_FIELDS.map((option) => (
            <option key={option.id} value={option.id}>
              {titleCase(option.label)}
            </option>
          ))}
        </select>
      </div>

      <div className="flex-1 space-y-0.5 overflow-auto p-2">
        {designerFields.map((field) => {
          const active = field.id === selectedFieldId;

          return (
            <button
              key={field.id}
              type="button"
              onClick={() => setSelectedFieldId(field.id)}
              className={`flex w-full items-center gap-2 rounded-md px-2 py-2 text-left ${
                active
                  ? "bg-[#eaf4fd] text-[#0072bc] ring-1 ring-[#0072bc]/30"
                  : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <span
                className={`shrink-0 ${active ? "text-[#0072bc]" : "text-slate-400"}`}
              >
                {field.kind === "repeater" ? (
                  <Copy size={15} />
                ) : (
                  <FileText size={15} />
                )}
              </span>

              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12.5px] font-semibold leading-tight">
                  {titleCase(field.label)}
                </span>
                <span className="block truncate text-[10px] font-normal leading-tight text-slate-400">
                  {field.id}
                  {field.kind === "repeater" ? " · repeater" : ""}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </>
  );

  const propertiesPanelBody = (
    <>
      <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3">
        {selectedField ? (
          <>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold text-slate-800">
                {titleCase(selectedField.label)}
              </p>
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                {selectedField.kind === "repeater" ? "Repeater" : "Field"}
              </p>
            </div>

            <button
              type="button"
              onClick={handleDeleteSelected}
              title="Delete element"
              aria-label="Delete element"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-red-400 hover:bg-red-50 hover:text-red-600"
            >
              <Trash2 size={16} />
            </button>
          </>
        ) : (
          <p className="text-[13px] font-semibold text-slate-800">
            Document Settings
          </p>
        )}
      </div>

      <div className="space-y-3 p-3">
        {!selectedField && (
          <>
            <PropertyGroup title="Document">
              <StackedInput
                label="Template Name"
                value={pageSettings.name}
                onChange={(value) => updatePageSetting("name", value)}
              />

              <div>
                <span className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-slate-400">
                  Paper Size
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <StackedInput
                    label="Width (cm)"
                    type="number"
                    value={String(pageSettings.paperWidth)}
                    onChange={(value) =>
                      updatePageSetting(
                        "paperWidth",
                        parseFiniteNumber(value, pageSettings.paperWidth),
                      )
                    }
                  />
                  <StackedInput
                    label="Height (cm)"
                    type="number"
                    value={String(pageSettings.paperHeight)}
                    onChange={(value) =>
                      updatePageSetting(
                        "paperHeight",
                        parseFiniteNumber(value, pageSettings.paperHeight),
                      )
                    }
                  />
                </div>
              </div>

              <StackedInput
                label="Base Font (pt)"
                type="number"
                value={String(pageSettings.fontPt)}
                onChange={(value) =>
                  updatePageSetting(
                    "fontPt",
                    parseFiniteNumber(value, pageSettings.fontPt),
                  )
                }
              />

              <div>
                <span className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-slate-400">
                  Print Offset
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <StackedInput
                    label="X (px)"
                    type="number"
                    value={String(pageSettings.offsetX)}
                    onChange={(value) =>
                      updatePageSetting(
                        "offsetX",
                        parseFiniteNumber(value, pageSettings.offsetX),
                      )
                    }
                  />
                  <StackedInput
                    label="Y (px)"
                    type="number"
                    value={String(pageSettings.offsetY)}
                    onChange={(value) =>
                      updatePageSetting(
                        "offsetY",
                        parseFiniteNumber(value, pageSettings.offsetY),
                      )
                    }
                  />
                </div>
                <p className="mt-1 text-[10px] leading-snug text-slate-400">
                  Designer pixels, not millimetres: {DOT_MATRIX_DESIGNER_PX_PER_CM}{" "}
                  px = 1 cm on paper. Saved values are unchanged.
                </p>
              </div>
            </PropertyGroup>

            <PropertyGroup title="Background" defaultOpen={false}>
              <button
                type="button"
                onClick={() => backgroundInputRef.current?.click()}
                className="flex h-9 w-full items-center gap-2 rounded-lg border border-gray-300 px-3 text-[13px] text-slate-600 outline-none focus:border-[#0072bc]"
              >
                <span
                  className="h-5 w-5 shrink-0 rounded border border-gray-300"
                  style={{ backgroundColor: pageSettings.backgroundColor }}
                />
                Background Color · {pageSettings.backgroundColor}
              </button>
            </PropertyGroup>

            <PropertyGroup
              title="Template Options"
              defaultOpen={false}
              icon={<Settings size={13} />}
            >
              <div className="grid grid-cols-1 gap-2.5">
                {templateOptionLabels.map((label) => (
                  <OptionRow
                    key={label}
                    label={label}
                    checked={Boolean(templateOptions[label])}
                    onChange={() =>
                      setTemplateOptions((prev) => ({
                        ...prev,
                        [label]: !prev[label],
                      }))
                    }
                  />
                ))}
              </div>
            </PropertyGroup>
          </>
        )}

        {selectedField && (
          <>
            <PropertyGroup title="Content">
              <StackedInput
                label="Label"
                value={selectedField.label}
                onChange={(value) => updateSelectedField("label", value)}
              />
            </PropertyGroup>

            <PropertyGroup title="Position">
              <div className="grid grid-cols-2 gap-2">
                <StackedInput
                  label="X"
                  type="number"
                  value={String(selectedField.x)}
                  onChange={(value) =>
                    updateSelectedField(
                      "x",
                      snapValue(parseFiniteNumber(value, selectedField.x)),
                    )
                  }
                />
                <StackedInput
                  label="Y"
                  type="number"
                  value={String(selectedField.y)}
                  onChange={(value) =>
                    updateSelectedField(
                      "y",
                      snapValue(parseFiniteNumber(value, selectedField.y)),
                    )
                  }
                />
              </div>
            </PropertyGroup>

            <PropertyGroup title="Size">
              <StackedInput
                label="Width (px)"
                type="number"
                value={String(selectedField.width)}
                onChange={(value) =>
                  updateSelectedField(
                    "width",
                    parseFiniteNumber(value, selectedField.width),
                  )
                }
              />
              {(() => {
                // Advisory only: never resizes, never blocks Save.
                const advisory = fieldWidthAdvisory(
                  selectedField.id,
                  Number(selectedField.width),
                  Number(pageSettings.fontPt) || 11,
                );
                return advisory ? (
                  <p
                    role="note"
                    data-testid="width-advisory"
                    className="mt-1 text-[10px] leading-snug text-amber-600"
                  >
                    {advisory.message}
                  </p>
                ) : null;
              })()}
            </PropertyGroup>

            <PropertyGroup title="Typography">
              <label className="block">
                <span className="mb-1 block text-[11px] font-medium text-slate-500">
                  Alignment
                </span>
                <select
                  value={selectedField.align || "left"}
                  onChange={(event) =>
                    updateSelectedField(
                      "align",
                      event.target.value as DotField["align"],
                    )
                  }
                  className="h-9 w-full rounded-lg border border-gray-300 bg-white px-3 text-[13px] outline-none focus:border-[#0072bc]"
                >
                  <option value="left">Left</option>
                  <option value="center">Center</option>
                  <option value="right">Right</option>
                </select>
              </label>
            </PropertyGroup>
          </>
        )}
      </div>
    </>
  );

  return (
    <div
      className="h-screen overflow-hidden bg-[#eef3f9] text-[#061b3a]"
      dir="ltr"
    >
      <header className="flex h-16 items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-1.5 overflow-hidden sm:gap-2">
          <button
            type="button"
            onClick={() => navigate("/settings/print")}
            aria-label="Print Settings"
            className="flex shrink-0 items-center gap-1 rounded p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-[#0072bc]"
          >
            <ArrowLeft size={17} />
            <span className="hidden text-[13px] font-medium sm:inline">
              Print Settings
            </span>
          </button>

          <span className="hidden shrink-0 text-slate-300 sm:inline">/</span>

          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
              Dot Matrix Studio
            </p>
            <p className="truncate text-[13px] font-semibold text-slate-800">
              {pageSettings.name}
            </p>
          </div>
        </div>

        <div className="hidden shrink-0 items-center gap-1.5 md:flex">
          <button
            type="button"
            onClick={() => setGridEnabled((prev) => !prev)}
            className={`flex h-8 items-center gap-1.5 rounded-md px-2 text-[11px] font-semibold ${
              gridEnabled ? "bg-blue-50 text-[#0072bc]" : "text-slate-500"
            }`}
          >
            <Grid3X3 size={14} />
            Grid
          </button>

          <button
            type="button"
            onClick={() => setSnapEnabled((prev) => !prev)}
            className={`flex h-8 items-center gap-1.5 rounded-md px-2 text-[11px] font-semibold ${
              snapEnabled ? "bg-blue-50 text-[#0072bc]" : "text-slate-500"
            }`}
          >
            Snap
          </button>

          <div className="flex items-center overflow-hidden rounded-full border border-gray-200 bg-slate-100">
            <button
              type="button"
              onClick={() => setZoom((prev) => Math.max(70, prev - 5))}
              aria-label="Zoom out"
              className="px-2.5 py-1.5 text-slate-500 hover:bg-white"
            >
              <ZoomOut size={14} />
            </button>
            <span className="px-2 text-[12px] font-bold">{zoom}%</span>
            <button
              type="button"
              onClick={() => setZoom((prev) => Math.min(120, prev + 5))}
              aria-label="Zoom in"
              className="px-2.5 py-1.5 text-slate-500 hover:bg-white"
            >
              <ZoomIn size={14} />
            </button>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
          {saveMessage && (
            <span className="hidden rounded-full bg-green-50 px-2 py-1 text-[11px] font-semibold text-green-700 sm:inline">
              {saveMessage}
            </span>
          )}

          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="hidden h-9 items-center rounded-lg border border-gray-300 px-3 text-[12px] font-semibold text-slate-600 hover:bg-slate-50 sm:flex sm:px-4 sm:text-[13px]"
          >
            Preview
          </button>

          <button
            type="button"
            onClick={handleSave}
            className="flex h-9 items-center gap-1.5 rounded-lg bg-[#0072bc] px-2.5 text-[12px] font-bold text-white hover:bg-[#005fa6] sm:px-5 sm:text-[13px]"
          >
            <Save size={15} />
            Save
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setMoreMenuOpen((open) => !open)}
              aria-label="More actions"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-gray-300 text-slate-600 hover:bg-slate-50"
            >
              <MoreHorizontal size={16} />
            </button>

            {moreMenuOpen && (
              <>
                <button
                  type="button"
                  aria-label="Close menu backdrop"
                  className="fixed inset-0 z-40 cursor-default"
                  onClick={() => setMoreMenuOpen(false)}
                />
                <div className="absolute right-0 top-full z-50 mt-1 w-48 overflow-hidden rounded-lg border border-gray-200 bg-white py-1 shadow-lg">
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewOpen(true);
                      setMoreMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-slate-600 hover:bg-slate-50 sm:hidden"
                  >
                    Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleNew();
                      setMoreMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-slate-600 hover:bg-slate-50"
                  >
                    <Plus size={15} />
                    New Template
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      navigate("/settings/print/dot-matrix-templates");
                      setMoreMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-slate-600 hover:bg-slate-50"
                  >
                    <FileText size={15} />
                    Templates
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      importInputRef.current?.click();
                      setMoreMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-slate-600 hover:bg-slate-50"
                  >
                    <Upload size={15} />
                    Import Template
                  </button>
                  <button
                    type="button"
                    onClick={handleExport}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-slate-600 hover:bg-slate-50"
                  >
                    <Download size={15} />
                    Export Template
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      backgroundInputRef.current?.click();
                      setMoreMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-slate-600 hover:bg-slate-50"
                  >
                    <Image size={15} />
                    Background Color
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      <input
        ref={importInputRef}
        type="file"
        accept="application/json"
        className="hidden"
        onChange={(event) => {
          handleImport(event.target.files?.[0]);
          event.target.value = "";
        }}
      />

      <input
        ref={backgroundInputRef}
        type="color"
        value={pageSettings.backgroundColor}
        className="hidden"
        onChange={(event) =>
          updatePageSetting("backgroundColor", event.target.value)
        }
      />

      <div className="grid h-[calc(100vh-64px)] grid-cols-1 overflow-hidden lg:grid-cols-[232px_minmax(0,1fr)_336px]">
        <aside className="hidden flex-col overflow-hidden border-r border-gray-200 bg-white lg:flex">
          {elementsPanelBody}
        </aside>

        <main className="relative overflow-auto bg-[#e4e9f1] p-6 sm:p-10">
          <div className="mx-auto mb-4 w-fit rounded-full border border-gray-200 bg-white px-3 py-1 text-[11px] font-semibold text-slate-500 shadow-sm">
            Dot Matrix Form · {paperSizeLabel}
          </div>

          <div
            ref={canvasRef}
            className="relative mx-auto rounded-t-2xl border border-slate-200 bg-white shadow-[0_8px_24px_rgba(15,23,42,0.08)]"
            onPointerMove={(event) => {
              if (!dragState) return;

              moveFieldFromPointer(
                event,
                dragState.fieldId,
                dragState.offsetX,
                dragState.offsetY,
              );
            }}
            onPointerUp={() => setDragState(null)}
            onPointerLeave={() => setDragState(null)}
            style={{
              width: `${pageSettings.paperWidth * DOT_MATRIX_DESIGNER_PX_PER_CM * (zoom / 100)}px`,
              height: `${pageSettings.paperHeight * DOT_MATRIX_DESIGNER_PX_PER_CM * (zoom / 100)}px`,
              minWidth: "720px",
              fontSize: `${pageSettings.fontPt}px`,
              transform: `translate(${designerPxAtZoom(pageSettings.offsetX, zoom)}px, ${designerPxAtZoom(pageSettings.offsetY, zoom)}px)`,
              backgroundImage: gridEnabled
                ? "linear-gradient(#e9eef5 1px, transparent 1px), linear-gradient(90deg, #e9eef5 1px, transparent 1px)"
                : "none",
              backgroundSize: `${DOT_MATRIX_DESIGNER_PX_PER_CM * (zoom / 100)}px ${DOT_MATRIX_DESIGNER_PX_PER_CM * (zoom / 100)}px`,
              backgroundColor: pageSettings.backgroundColor,
            }}
          >
            <span
              className="absolute rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-bold text-slate-500"
              style={{ left: "0%", top: "47%" }}
            >
              ITEMS TABLE
            </span>

            {designerFields.map((field) => {
              const active = selectedFieldId === field.id;

              return (
                <button
                  key={field.id}
                  type="button"
                  onPointerDown={(event) =>
                    handleFieldPointerDown(event, field)
                  }
                  onPointerMove={(event) => {
                    if (!dragState) return;

                    moveFieldFromPointer(
                      event as unknown as React.PointerEvent<HTMLDivElement>,
                      dragState.fieldId,
                      dragState.offsetX,
                      dragState.offsetY,
                    );
                  }}
                  onPointerUp={() => setDragState(null)}
                  className={`absolute cursor-move touch-none select-none rounded border border-dashed px-2 py-1 text-[11px] text-slate-500 ${
                    active
                      ? "border-[#0072bc] bg-blue-50"
                      : field.kind === "repeater"
                        ? "border-emerald-300 bg-emerald-50/70"
                        : "border-blue-200 bg-slate-50/70"
                  }`}
                  style={{
                    left: `${field.x}%`,
                    top: `${field.y}%`,
                    width: `${designerPxAtZoom(field.width, zoom)}px`,
                    textAlign: field.align || "left",
                  }}
                >
                  {field.label}
                  {field.kind === "repeater" && (
                    <span className="mt-0.5 block text-[9px] font-bold uppercase tracking-wide text-emerald-600">
                      Repeater
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </main>

        <aside className="hidden flex-col overflow-auto border-l border-gray-200 bg-white lg:flex">
          {propertiesPanelBody}
        </aside>
      </div>

      {/* Mobile / tablet: Elements and Properties collapse into drawers below `lg`. */}
      <div className="fixed inset-x-0 bottom-0 z-20 flex items-center justify-center gap-2 border-t border-gray-200 bg-white px-3 py-2 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileElementsOpen(true)}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-gray-200 py-2 text-[12px] font-semibold text-slate-600"
        >
          <LayoutList size={15} />
          Elements
        </button>

        <button
          type="button"
          onClick={() => setMobilePropsOpen(true)}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-gray-200 py-2 text-[12px] font-semibold text-slate-600"
        >
          <SlidersHorizontal size={15} />
          Properties
        </button>
      </div>

      {mobileElementsOpen && (
        <div className="fixed inset-0 z-30 lg:hidden">
          <button
            type="button"
            aria-label="Close panel backdrop"
            className="absolute inset-0 bg-black/30"
            onClick={() => setMobileElementsOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 flex w-[85%] max-w-xs flex-col overflow-hidden bg-white shadow-xl">
            <div className="flex items-center justify-end border-b border-gray-100 px-2 py-1.5">
              <button
                type="button"
                onClick={() => setMobileElementsOpen(false)}
                aria-label="Close"
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>
            {elementsPanelBody}
          </div>
        </div>
      )}

      {mobilePropsOpen && (
        <div className="fixed inset-0 z-30 lg:hidden">
          <button
            type="button"
            aria-label="Close panel backdrop"
            className="absolute inset-0 bg-black/30"
            onClick={() => setMobilePropsOpen(false)}
          />
          <div className="absolute inset-y-0 right-0 flex w-[85%] max-w-xs flex-col overflow-auto bg-white shadow-xl">
            <div className="flex items-center justify-end px-2 py-1.5">
              <button
                type="button"
                onClick={() => setMobilePropsOpen(false)}
                aria-label="Close"
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>
            {propertiesPanelBody}
          </div>
        </div>
      )}

      {previewOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/45 p-8">
          <div className="max-h-full w-full max-w-5xl overflow-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-800">Preview</h2>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
            </div>

            {/* Same component real dot-matrix printing uses, bound to clearly
                labelled sample data instead of the raw field labels. */}
            <DotMatrixPrintPreview
              printData={sampleDocument}
              customTemplate={{ pageSettings, designerFields, templateOptions }}
            />
            <p className="mt-3 text-center text-xs text-slate-500">
              Sample data - not a real document
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

function StackedInput({
  label,
  value,
  type = "text",
  onChange,
}: {
  label: string;
  value: string;
  type?: "text" | "number";
  onChange: (value: string) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-medium text-slate-500">
        {label}
      </span>
      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-9 w-full rounded-lg border border-gray-300 bg-white px-3 text-[13px] outline-none focus:border-[#0072bc]"
      />
    </label>
  );
}

function OptionRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onChange}
      className="flex w-full items-center gap-2 text-left text-[12.5px] font-medium text-[#061b44]"
    >
      <span
        className={`relative h-[18px] w-8 shrink-0 rounded-full border transition ${
          checked
            ? "border-sky-200 bg-sky-200"
            : "border-slate-300 bg-slate-100"
        }`}
      >
        <span
          className={`absolute top-0.5 h-3.5 w-3.5 rounded-full shadow transition ${
            checked ? "left-[15px] bg-[#0072bc]" : "left-0.5 bg-white"
          }`}
        />
      </span>
      <span className="truncate">{label}</span>
    </button>
  );
}
