import { type ReactNode, useState } from "react";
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
import { useNavigate } from "react-router-dom";

type DotField = {
  id: string;
  label: string;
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
};

type DotMatrixDesignerState = {
  pageSettings: DotMatrixPageSettings;
  designerFields: DotField[];
};

const STORAGE_KEY = "dotMatrixDesignerTemplate";

const defaultPageSettings: DotMatrixPageSettings = {
  name: "Complete Invoice Tem",
  paperWidth: 24.2,
  paperHeight: 28,
  fontPt: 11,
  offsetX: 0,
  offsetY: 0,
};

const defaultFields: DotField[] = [
  { id: "customer", label: "CUSTOMER NAME", x: 24, y: 28, width: 130, align: "center" },
  { id: "invoice", label: "INVOICE NO", x: 62, y: 28, width: 88, align: "center" },
  { id: "date", label: "DATE", x: 62, y: 33, width: 52, align: "center" },
  { id: "salesman", label: "SALESMAN", x: 62, y: 38, width: 78, align: "center" },
  { id: "sl", label: "SL", x: 8, y: 49, width: 50, align: "center" },
  { id: "description", label: "DESCRIPTION", x: 13, y: 49, width: 340 },
  { id: "qty", label: "QTY", x: 54, y: 49, width: 70, align: "right" },
  { id: "rate", label: "RATE", x: 64, y: 49, width: 64, align: "right" },
  { id: "amount", label: "AMOUNT", x: 71, y: 49, width: 78, align: "right" },
];

function loadDesignerState(): DotMatrixDesignerState {
  const saved = localStorage.getItem(STORAGE_KEY);

  if (!saved) {
    return {
      pageSettings: defaultPageSettings,
      designerFields: defaultFields,
    };
  }

  try {
    const parsed = JSON.parse(saved) as Partial<DotMatrixDesignerState>;

    return {
      pageSettings: {
        ...defaultPageSettings,
        ...parsed.pageSettings,
      },
      designerFields:
        parsed.designerFields && parsed.designerFields.length > 0
          ? parsed.designerFields
          : defaultFields,
    };
  } catch {
    return {
      pageSettings: defaultPageSettings,
      designerFields: defaultFields,
    };
  }
}

export default function DotMatrixDesignerPage() {
  const navigate = useNavigate();

  const savedState = loadDesignerState();

  const [pageSettings, setPageSettings] = useState<DotMatrixPageSettings>(
    savedState.pageSettings
  );
  const [designerFields, setDesignerFields] = useState<DotField[]>(
    savedState.designerFields
  );
  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(null);
  const [gridEnabled, setGridEnabled] = useState(true);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [zoom, setZoom] = useState(88);
  const [saveMessage, setSaveMessage] = useState("");

  const selectedField =
    designerFields.find((field) => field.id === selectedFieldId) || null;

  const updatePageSetting = <K extends keyof DotMatrixPageSettings>(
    key: K,
    value: DotMatrixPageSettings[K]
  ) => {
    setPageSettings((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const updateSelectedField = <K extends keyof DotField>(
    key: K,
    value: DotField[K]
  ) => {
    if (!selectedFieldId) return;

    setDesignerFields((prev) =>
      prev.map((field) =>
        field.id === selectedFieldId ? { ...field, [key]: value } : field
      )
    );
  };

  const handleSave = () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        pageSettings,
        designerFields,
      })
    );

    setSaveMessage("Saved");
    window.setTimeout(() => setSaveMessage(""), 1200);
  };

  const handleNew = () => {
    setPageSettings(defaultPageSettings);
    setDesignerFields(defaultFields);
    setSelectedFieldId(null);
    localStorage.removeItem(STORAGE_KEY);
    setSaveMessage("New template");
    window.setTimeout(() => setSaveMessage(""), 1200);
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

  const handleDeleteSelected = () => {
    if (!selectedFieldId) return;

    setDesignerFields((prev) =>
      prev.filter((field) => field.id !== selectedFieldId)
    );
    setSelectedFieldId(null);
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

        <ToolbarButton icon={<Plus size={15} />} label="New" onClick={handleNew} />
        <ToolbarButton active icon={<Save size={15} />} label="Save" onClick={handleSave} />

        <Divider />

        <ToolbarButton
          ghost
          icon={<FileText size={15} />}
          label="Templates"
          onClick={() => navigate("/settings/print/dot-matrix-templates")}
        />
        <ToolbarButton ghost icon={<Plus size={15} />} label="Field" onClick={handleAddField} />
        <ToolbarButton ghost icon={<Copy size={15} />} label="Repeater" />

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

        <ToolbarButton ghost icon={<Upload size={15} />} label="Import" />
        <ToolbarButton ghost icon={<Download size={15} />} label="Export" />
        <ToolbarButton ghost icon={<Image size={15} />} label="Background" />

        <div className="ml-auto flex shrink-0 items-center gap-1">
          {saveMessage && (
            <span className="rounded-full bg-green-50 px-2 py-1 text-[11px] font-semibold text-green-700">
              {saveMessage}
            </span>
          )}

          <ToolbarButton label="Preview" />
          <ToolbarButton icon={<Settings size={15} />} label="Options" />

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

      <div className="grid min-h-[calc(100vh-54px)] grid-cols-[minmax(0,1fr)_360px] gap-4 overflow-visible">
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
                updatePageSetting("paperWidth", Number(value))
              }
            />

            <EditableInput
              label="Paper H (cm)"
              type="number"
              value={String(pageSettings.paperHeight)}
              onChange={(value) =>
                updatePageSetting("paperHeight", Number(value))
              }
            />

            <EditableInput
              label="Font Pt"
              type="number"
              value={String(pageSettings.fontPt)}
              onChange={(value) => updatePageSetting("fontPt", Number(value))}
            />

            <EditableInput
              label="Offset X (mm)"
              type="number"
              value={String(pageSettings.offsetX)}
              onChange={(value) => updatePageSetting("offsetX", Number(value))}
            />

            <EditableInput
              label="Offset Y (mm)"
              type="number"
              value={String(pageSettings.offsetY)}
              onChange={(value) => updatePageSetting("offsetY", Number(value))}
            />
          </div>

          <div className="overflow-visible px-14 pb-10">
            <div
              className="relative mx-auto rounded-t-2xl border border-slate-200 bg-white shadow-[0_8px_24px_rgba(15,23,42,0.08)]"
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
                  onClick={() => setSelectedFieldId(field.id)}
                  className={`absolute rounded border border-dashed px-2 py-1 text-[11px] text-slate-500 ${
                    selectedFieldId === field.id
                      ? "border-[#0072bc] bg-blue-50"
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

        <aside className="min-w-0 rounded-bl-2xl border-l border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="text-base font-semibold text-slate-700">Properties</h2>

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
                    onChange={(value) => updateSelectedField("x", Number(value))}
                  />

                  <EditableInput
                    label="Y Position"
                    type="number"
                    value={String(selectedField.y)}
                    onChange={(value) => updateSelectedField("y", Number(value))}
                  />
                </div>

                <EditableInput
                  label="Width"
                  type="number"
                  value={String(selectedField.width)}
                  onChange={(value) =>
                    updateSelectedField("width", Number(value))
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
                        event.target.value as DotField["align"]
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
        </aside>
      </div>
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

function Divider() {
  return <span className="h-8 w-px shrink-0 bg-slate-200" />;
}