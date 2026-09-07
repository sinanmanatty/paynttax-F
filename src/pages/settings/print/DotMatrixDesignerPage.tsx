import { type ReactNode, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Copy,
  Download,
  FileText,
  Grid3X3,
  Image,
  Plus,
  Save,
  Settings,
  Trash2,
  Upload,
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

export default function DotMatrixDesignerPage() {
  const navigate = useNavigate();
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

  useEffect(() => {
    document.body.style.overflow = previewOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [previewOpen]);
  const [optionsOpen, setOptionsOpen] = useState(false);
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
        updatePrintSetting("selectedTemplate", selectedTemplate);

        return savePrintSettings({
          print_mode: "dot_matrix",
          selected_template: selectedTemplate,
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
              selectedTemplate,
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

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#eef3f9] text-[#061b3a]">
      <header className="flex h-[54px] items-center gap-1 overflow-hidden border-b border-slate-200 bg-white px-2">
        <button
          type="button"
          onClick={() => navigate("/settings/print")}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#061b3a] hover:bg-slate-100"
        >
          <ArrowLeft size={18} />
        </button>

        <h1 className="mr-1 shrink-0 text-sm font-bold">Designer</h1>

        <ToolbarButton
          icon={<Plus size={15} />}
          label="New"
          onClick={handleNew}
        />
        <ToolbarButton
          active
          icon={<Save size={15} />}
          label="Save"
          onClick={handleSave}
        />

        <Divider />

        <ToolbarButton
          ghost
          icon={<FileText size={15} />}
          label="Templates"
          onClick={() => navigate("/settings/print/dot-matrix-templates")}
        />
        <ToolbarButton
          ghost
          icon={<Plus size={15} />}
          label="Field"
          onClick={handleAddField}
        />
        <ToolbarButton
          ghost
          icon={<Copy size={15} />}
          label="Repeater"
          onClick={handleAddRepeater}
        />

        <select
          value=""
          onChange={(event) => handleAddLetterheadField(event.target.value)}
          className="h-8 shrink-0 rounded-md border border-blue-300 bg-white px-2 text-[11px] font-semibold text-[#0072bc] outline-none hover:bg-blue-50"
          title="Add an optional company letterhead field"
        >
          <option value="" disabled>
            + Letterhead
          </option>
          {LETTERHEAD_FIELD_OPTIONS.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>

        <Divider />

        <ToggleButton
          active={gridEnabled}
          onClick={() => setGridEnabled((prev) => !prev)}
          icon={<Grid3X3 size={16} />}
          label="Grid"
        />

        <ToggleButton
          active={snapEnabled}
          onClick={() => setSnapEnabled((prev) => !prev)}
          label="Snap"
        />

        <div className="flex shrink-0 items-center gap-1 px-1">
          <ZoomOut size={14} />
          <input
            type="range"
            min={70}
            max={120}
            value={zoom}
            onChange={(event) => setZoom(Number(event.target.value))}
            className="w-[72px] accent-[#0072bc]"
          />
          <ZoomIn size={14} />
          <span className="w-7 text-[11px] text-slate-600">{zoom}%</span>
        </div>

        <ToolbarButton
          ghost
          icon={<Upload size={15} />}
          label="Import"
          onClick={() => importInputRef.current?.click()}
        />
        <ToolbarButton
          ghost
          icon={<Download size={15} />}
          label="Export"
          onClick={handleExport}
        />
        <ToolbarButton
          ghost
          icon={<Image size={15} />}
          label="Background"
          onClick={() => backgroundInputRef.current?.click()}
        />

        <div className="ml-auto flex shrink-0 items-center gap-1">
          {saveMessage && (
            <span className="rounded-full bg-green-50 px-2 py-1 text-[11px] font-semibold text-green-700">
              {saveMessage}
            </span>
          )}

          <ToolbarButton label="Preview" onClick={() => setPreviewOpen(true)} />
          <ToolbarButton
            active={optionsOpen}
            icon={<Settings size={15} />}
            label="Options"
            onClick={() => setOptionsOpen((prev) => !prev)}
          />

          <button
            type="button"
            onClick={handleDeleteSelected}
            disabled={!selectedFieldId}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-rose-500 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Trash2 size={16} />
          </button>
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

      <div className="grid min-h-[calc(100vh-54px)] grid-cols-[minmax(0,1fr)_620px] gap-4 overflow-visible">
        <main className="min-w-0 overflow-visible rounded-br-2xl bg-white shadow-sm">
          <div className="grid grid-cols-6 gap-3 px-3 py-3">
            <EditableInput
              label="Name"
              value={pageSettings.name}
              onChange={(value) => updatePageSetting("name", value)}
            />

            <EditableInput
              label="Paper W (cm)"
              type="number"
              value={String(pageSettings.paperWidth)}
              onChange={(value) =>
                updatePageSetting(
                  "paperWidth",
                  parseFiniteNumber(value, pageSettings.paperWidth),
                )
              }
            />

            <EditableInput
              label="Paper H (cm)"
              type="number"
              value={String(pageSettings.paperHeight)}
              onChange={(value) =>
                updatePageSetting(
                  "paperHeight",
                  parseFiniteNumber(value, pageSettings.paperHeight),
                )
              }
            />

            <EditableInput
              label="Font Pt"
              type="number"
              value={String(pageSettings.fontPt)}
              onChange={(value) =>
                updatePageSetting(
                  "fontPt",
                  parseFiniteNumber(value, pageSettings.fontPt),
                )
              }
            />

            <EditableInput
              label="Offset X (mm)"
              type="number"
              value={String(pageSettings.offsetX)}
              onChange={(value) =>
                updatePageSetting(
                  "offsetX",
                  parseFiniteNumber(value, pageSettings.offsetX),
                )
              }
            />

            <EditableInput
              label="Offset Y (mm)"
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

          <div className="overflow-visible px-14 pb-10">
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
                width: `${pageSettings.paperWidth * 36 * (zoom / 100)}px`,
                height: `${pageSettings.paperHeight * 36 * (zoom / 100)}px`,
                minWidth: "720px",
                fontSize: `${pageSettings.fontPt}px`,
                transform: `translate(${pageSettings.offsetX}px, ${pageSettings.offsetY}px)`,
                backgroundImage: gridEnabled
                  ? "linear-gradient(#e9eef5 1px, transparent 1px), linear-gradient(90deg, #e9eef5 1px, transparent 1px)"
                  : "none",
                backgroundSize: `${36 * (zoom / 100)}px ${36 * (zoom / 100)}px`,
                backgroundColor: pageSettings.backgroundColor,
              }}
            >
              <span
                className="absolute text-xs font-bold text-slate-600"
                style={{ left: "0%", top: "47%" }}
              >
                ITEMS TABLE
              </span>

              {designerFields.map((field) => (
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
                    selectedFieldId === field.id
                      ? "border-[#0072bc] bg-blue-50"
                      : field.kind === "repeater"
                        ? "border-emerald-300 bg-emerald-50/70"
                        : "border-blue-200 bg-slate-50/70"
                  }`}
                  style={{
                    left: `${field.x}%`,
                    top: `${field.y}%`,
                    width: `${field.width}px`,
                    textAlign: field.align || "left",
                  }}
                >
                  {field.label}
                </button>
              ))}
            </div>
          </div>
        </main>

        <aside className="min-w-0 space-y-3 overflow-y-auto pr-3">
          {optionsOpen && (
            <section className="max-h-[330px] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-base font-medium text-slate-600">
                Template Options
              </h2>

              <div className="mt-4 border-t border-slate-200 pt-4">
                <div className="grid grid-cols-2 gap-x-7 gap-y-5">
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
              </div>
            </section>
          )}

          <section className="min-h-[480px] rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-semibold text-slate-700">
              Properties
            </h2>

            <div className="mt-3 border-t border-slate-200 pt-3">
              {!selectedField ? (
                <p className="text-sm text-slate-500">
                  Select a field or repeater to edit.
                </p>
              ) : (
                <div className="space-y-3">
                  <EditableInput
                    label="Label"
                    value={selectedField.label}
                    onChange={(value) => updateSelectedField("label", value)}
                  />

                  <div className="grid grid-cols-2 gap-2">
                    <EditableInput
                      label="X Position"
                      type="number"
                      value={String(selectedField.x)}
                      onChange={(value) =>
                        updateSelectedField(
                          "x",
                          snapValue(parseFiniteNumber(value, selectedField.x)),
                        )
                      }
                    />

                    <EditableInput
                      label="Y Position"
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

                  <EditableInput
                    label="Width"
                    type="number"
                    value={String(selectedField.width)}
                    onChange={(value) =>
                      updateSelectedField(
                        "width",
                        parseFiniteNumber(value, selectedField.width),
                      )
                    }
                  />

                  <label className="relative block">
                    <span className="absolute -top-2 left-3 bg-white px-1 text-[11px] text-slate-500">
                      Align
                    </span>

                    <select
                      value={selectedField.align || "left"}
                      onChange={(event) =>
                        updateSelectedField(
                          "align",
                          event.target.value as DotField["align"],
                        )
                      }
                      className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 pt-1 text-sm text-[#061b3a] outline-none focus:border-[#0072bc]"
                    >
                      <option value="left">Left</option>
                      <option value="center">Center</option>
                      <option value="right">Right</option>
                    </select>
                  </label>
                </div>
              )}
            </div>
          </section>
        </aside>
      </div>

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

            <div
              className="relative mx-auto border border-slate-200"
              style={{
                width: `${pageSettings.paperWidth * 28}px`,
                height: `${pageSettings.paperHeight * 28}px`,
                backgroundColor: pageSettings.backgroundColor,
                fontSize: `${pageSettings.fontPt}px`,
              }}
            >
              {designerFields.map((field) => (
                <span
                  key={field.id}
                  className="absolute px-1 text-slate-700"
                  style={{
                    left: `${field.x}%`,
                    top: `${field.y}%`,
                    width: `${field.width}px`,
                    textAlign: field.align || "left",
                  }}
                >
                  {field.label}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ToolbarButton({
  label,
  icon,
  active,
  ghost,
  onClick,
}: {
  label: string;
  icon?: ReactNode;
  active?: boolean;
  ghost?: boolean;
  onClick?: () => void;
}) {
  const shortLabel =
    label === "Templates"
      ? "Temp"
      : label === "Background"
        ? "Bg"
        : label === "Options"
          ? "Opt"
          : label === "Repeater"
            ? "Repeat"
            : label;

  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex h-8 shrink-0 items-center gap-1 rounded-md px-2 text-[11px] font-semibold ${
        active
          ? "bg-[#0072bc] text-white"
          : ghost
            ? "text-[#0072bc] hover:bg-blue-50"
            : "border border-blue-300 bg-white text-[#0072bc] hover:bg-blue-50"
      }`}
    >
      {icon}
      <span>{shortLabel}</span>
    </button>
  );
}

function ToggleButton({
  label,
  icon,
  active,
  onClick,
}: {
  label: string;
  icon?: ReactNode;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-8 shrink-0 items-center gap-1 rounded-md px-1 text-[11px] font-semibold text-[#061b3a]"
    >
      <span
        className={`relative h-4 w-7 rounded-full ${
          active ? "bg-sky-200" : "bg-slate-200"
        }`}
      >
        <span
          className={`absolute top-0.5 h-3 w-3 rounded-full bg-[#0072bc] transition ${
            active ? "left-[13px]" : "left-0.5"
          }`}
        />
      </span>
      {icon}
      <span>{label}</span>
    </button>
  );
}

function EditableInput({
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
    <label className="relative block">
      <span className="absolute -top-2 left-3 bg-white px-1 text-[11px] text-slate-500">
        {label}
      </span>
      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 pt-1 text-sm text-[#061b3a] outline-none focus:border-[#0072bc]"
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
      className="flex w-full items-center gap-2 text-left text-sm font-medium text-[#061b44]"
    >
      <span
        className={`relative h-5 w-9 shrink-0 rounded-full border transition ${
          checked
            ? "border-sky-200 bg-sky-200"
            : "border-slate-300 bg-slate-100"
        }`}
      >
        <span
          className={`absolute top-0.5 h-4 w-4 rounded-full shadow transition ${
            checked ? "left-[18px] bg-[#0072bc]" : "left-0.5 bg-white"
          }`}
        />
      </span>
      <span>{label}</span>
    </button>
  );
}

function Divider() {
  return <span className="h-8 w-px shrink-0 bg-slate-200" />;
}
