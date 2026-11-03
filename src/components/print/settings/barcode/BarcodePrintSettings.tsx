import { useEffect, useState } from "react";
import { ChevronDown, ChevronUp, Minus, Plus, RotateCcw, Save, Upload } from "lucide-react";
import toast from "react-hot-toast";

import { usePrintCompanyProfile } from "../../../../utils/printCompanyProfile";
import { usePrintSettings } from "../../../../context/PrintSettingsContext";
import {
  createPrintTemplate,
  getPrintTemplates,
  updatePrintTemplate,
  type PrintTemplateRecord,
} from "../../../../services/printSettingsService";
import BarcodeDesignLabel from "./BarcodeDesignLabel";
import {
  ADDABLE_SYSTEM_FIELD_KEYS,
  DPI_OPTIONS,
  applyCompanyCurrency,
  normalizeBarcodeSettings,
  type BarcodeContentFieldKey,
  type BarcodeContentFieldSetting,
  type BarcodeDesignerSettings,
  type BarcodeLabelData,
  type CustomBarcodeField,
} from "./barcodeDesignerTypes";
import { buildFieldRows } from "./barcodeFieldRows";
import BarcodeFieldModal, {
  newCustomFieldId,
  type ModalState,
} from "./BarcodeFieldModal";
import { AppearanceControls, NumberField, PositionControls } from "./barcodeSettingsUI";

const COLUMN_OPTIONS = [1, 2, 3, 4] as const;
const UNIT_OPTIONS = ["mm", "cm", "in"] as const;

// Pure width/height/unit presets for the Designer's Label Setup — distinct
// from barcodeDesignerTypes' LABEL_PRESETS (used by the Preview tab's
// "Label Design" picker), which also swap columns and field visibility.
// These only ever patch labelWidth/labelHeight/unit, so they can't silently
// change anything else about a saved design; "Custom" is just whatever the
// current width/height don't match one of the presets below.
const SIZE_PRESETS = [
  { key: "38x22", label: "38 × 22 mm", width: 38, height: 22, unit: "mm" as const },
  { key: "50x25", label: "50 × 25 mm", width: 50, height: 25, unit: "mm" as const },
  { key: "50x30", label: "50 × 30 mm", width: 50, height: 30, unit: "mm" as const },
];

const sampleLabel: BarcodeLabelData = {
  name: "Premium Green Tea 250g",
  code: "SKU-00123",
  barcode: "SKU-00123",
  price: 250,
  companyName: "ABC Traders Pvt. Ltd.",
  packDate: "2026-08",
  expiry: "2027-08",
};

/** Collapsible section — matches the accordion look of the reference
 * Barcode Designer page (Layout / Margins / Logo / Contents to show). */
function Accordion({
  title,
  action,
  defaultOpen = true,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="rounded-xl border border-gray-200 bg-white">
      <div className="flex items-center justify-between border-b border-gray-100 px-5 py-3">
        <button
          type="button"
          onClick={() => setOpen(!open)}
          className="flex items-center gap-2 text-[13px] font-semibold text-slate-700"
        >
          {title}
          {open ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
        </button>
        {action}
      </div>
      {open ? <div className="p-5">{children}</div> : null}
    </div>
  );
}

/** Designer tab — matches the reference Barcode Designer page: a top bar
 * for loading/saving named designs (backed by the existing print-templates
 * API, print_type="barcode"), then Layout / Margins / Logo / Contents to
 * show sections on the left and a live Preview on the right. */
export default function BarcodePrintSettings() {
  const { settings, updateSetting } = usePrintSettings();
  const companyProfile = usePrintCompanyProfile();
  // Only a successfully loaded tenant currency; never the neutral fallback.
  const currencySymbol = companyProfile.currencyResolved ? companyProfile.currencySymbol : undefined;
  const designer = normalizeBarcodeSettings(settings.barcodeSettings, currencySymbol);
  // Which Elements row is selected, driving the contextual Properties panel
  // on the right (null = nothing selected = show Label Setup defaults).
  // Same role the old inline-accordion "expandedRow" played, just rendered
  // in a separate panel instead of expanding in place.
  const [expandedRow, setExpandedRow] = useState<string | null>(null);
  const [modal, setModal] = useState<ModalState | null>(null);
  // Canvas zoom — display-only. Never touches designer settings, so it can
  // never change what actually prints (labelWidth/Height/DPI etc. below).
  const [zoom, setZoom] = useState(100);

  const [templates, setTemplates] = useState<PrintTemplateRecord[]>([]);
  const [loadedTemplateId, setLoadedTemplateId] = useState<number | null>(null);
  const [designName, setDesignName] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    // print_mode here was "barcode", which the backend's PrintMode enum
    // (regular/thermal/dot_matrix) has never accepted — this GET silently
    // swallowed the resulting error via .catch(() => {}), so the saved-design
    // dropdown was always empty. print_type: "barcode" already scopes these
    // to barcode templates specifically; print_mode: "regular" is the same
    // value every other non-thermal/non-dot-matrix print template uses.
    getPrintTemplates({ print_type: "barcode", print_mode: "regular" })
      .then((res) => setTemplates(res.data?.data ?? []))
      .catch(() => {});
  }, []);

  const patch = (partial: Partial<BarcodeDesignerSettings>) => {
    updateSetting("barcodeSettings", { ...designer, ...partial });
  };

  const patchField = (
    key: BarcodeContentFieldKey,
    partial: Partial<BarcodeContentFieldSetting>,
  ) => {
    patch({ fields: { ...designer.fields, [key]: { ...designer.fields[key], ...partial } } });
  };

  const patchCustom = (id: string, partial: Partial<CustomBarcodeField>) => {
    patch({
      customFields: designer.customFields.map((field) =>
        field.id === id ? { ...field, ...partial } : field,
      ),
    });
  };

  const createCustom = (name: string, value: string, isStatic: boolean) => {
    const field: CustomBarcodeField = {
      id: newCustomFieldId(),
      name: name.trim() || "Custom Field",
      value,
      visible: isStatic,
      fontSize: 9,
      fontFamily: "Arial",
      color: "#000000",
      italic: false,
      weight: "normal",
    };
    patch({ customFields: [...designer.customFields, field] });
  };

  const addSystemField = (key: BarcodeContentFieldKey) => {
    patch({
      activeFields: [...designer.activeFields, key],
      fields: { ...designer.fields, [key]: { ...designer.fields[key], visible: true } },
    });
  };

  const swapField = (oldKey: BarcodeContentFieldKey, newKey: BarcodeContentFieldKey) => {
    patch({
      activeFields: designer.activeFields.map((k) => (k === oldKey ? newKey : k)),
      fields: {
        ...designer.fields,
        [oldKey]: { ...designer.fields[oldKey], visible: false },
        [newKey]: { ...designer.fields[newKey], visible: true },
      },
    });
  };

  const swapToCustom = (oldKey: BarcodeContentFieldKey) => {
    const field: CustomBarcodeField = {
      id: newCustomFieldId(),
      name: "Custom Field",
      value: "",
      visible: true,
      fontSize: 9,
      fontFamily: "Arial",
      color: "#000000",
      italic: false,
      weight: "normal",
    };
    patch({
      activeFields: designer.activeFields.filter((k) => k !== oldKey),
      fields: { ...designer.fields, [oldKey]: { ...designer.fields[oldKey], visible: false } },
      customFields: [...designer.customFields, field],
    });
    setModal({ mode: "edit-custom", id: field.id });
  };

  const handleLoadDesign = (templateId: string) => {
    if (!templateId) return;
    const template = templates.find((t) => String(t.id) === templateId);
    if (!template) return;
    updateSetting("barcodeSettings", normalizeBarcodeSettings(template.settings as Partial<BarcodeDesignerSettings>, currencySymbol));
    setLoadedTemplateId(template.id);
    setDesignName(template.template_name);
  };

  const handleCreateNew = () => {
    setLoadedTemplateId(null);
    setDesignName("");
    updateSetting("barcodeSettings", normalizeBarcodeSettings(null, currencySymbol));
  };

  const handleSaveDesign = async () => {
    if (!designName.trim()) {
      toast.error("Enter a name for this layout first");
      return;
    }
    setSaving(true);
    try {
      if (loadedTemplateId) {
        await updatePrintTemplate(loadedTemplateId, {
          template_name: designName,
          settings: designer,
        });
        toast.success("Design updated");
      } else {
        const res = await createPrintTemplate({
          template_name: designName,
          print_type: "barcode",
          print_mode: "regular",
          settings: designer,
        });
        setLoadedTemplateId(res.data?.data?.id ?? null);
        toast.success("Design saved");
      }
      const refreshed = await getPrintTemplates({ print_type: "barcode", print_mode: "regular" });
      setTemplates(refreshed.data?.data ?? []);
    } catch {
      toast.error("Could not save this design");
    } finally {
      setSaving(false);
    }
  };

  const handleLogoUpload = (file: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => patch({ logoUrl: String(reader.result) });
    reader.readAsDataURL(file);
  };

  // Elements list — same buildFieldRows()/customFields data the old
  // accordion iterated over, just rendered as selectable rows instead of
  // inline-expanding ones. Selecting a row shows its Value/Position/
  // Appearance controls in the Properties panel instead of expanding below
  // the row itself.
  const systemRows = buildFieldRows(designer.activeFields).map(({ key, row, editsPrefix }) => {
    const field = designer.fields[key];
    return {
      rowId: `${key}-${row}`,
      label: row,
      checked: editsPrefix ? !!field.showLabel : field.visible,
      onToggle: () =>
        editsPrefix
          ? patchField(key, { showLabel: !field.showLabel })
          : patchField(key, { visible: !field.visible }),
      kind: "system" as const,
      key,
      editsPrefix,
      field,
    };
  });

  const customRows = designer.customFields.map((field) => ({
    rowId: `custom-${field.id}`,
    label: field.name,
    checked: field.visible,
    onToggle: () => patchCustom(field.id, { visible: !field.visible }),
    kind: "custom" as const,
    field,
  }));

  const selectedSystemRow = systemRows.find((r) => r.rowId === expandedRow) ?? null;
  const selectedCustomRow = customRows.find((r) => r.rowId === expandedRow) ?? null;

  const matchedSizePreset = SIZE_PRESETS.find(
    (p) => p.width === designer.labelWidth && p.height === designer.labelHeight,
  );

  return (
    <div className="space-y-3">
      {/* ── Toolbar ──────────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3">
        <h3 className="text-[14px] font-semibold text-slate-700">
          Barcode Designer
        </h3>

        <select
          value={loadedTemplateId ?? ""}
          onChange={(event) => handleLoadDesign(event.target.value)}
          className="h-9 min-w-[180px] rounded-lg border border-gray-300 px-2 text-[13px] outline-none focus:border-[#0146AD]"
        >
          <option value="">Select saved design...</option>
          {templates.map((template) => (
            <option key={template.id} value={template.id}>
              {template.template_name}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={handleCreateNew}
          className="flex h-9 items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 text-[13px] font-medium text-slate-600 hover:border-[#0146AD] hover:text-[#0146AD]"
        >
          <Plus size={14} />
          New Design
        </button>

        <input
          type="text"
          value={designName}
          onChange={(event) => setDesignName(event.target.value)}
          placeholder="Name for this layout"
          className="h-9 min-w-[180px] flex-1 rounded-lg border border-gray-300 px-3 text-[13px] outline-none focus:border-[#0146AD]"
        />

        <div className="ml-auto flex gap-2">
          <button
            type="button"
            onClick={() => updateSetting("barcodeSettings", applyCompanyCurrency(designer, currencySymbol ?? ""))}
            disabled={!currencySymbol || designer.fields.cursymbol.label === currencySymbol}
            title={
              currencySymbol
                ? `Sets the label currency to ${currencySymbol} in your active working settings, which are saved automatically. Saved named designs are not changed until you click Save Design.`
                : "Company currency has not loaded"
            }
            className="flex h-9 items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 text-[13px] font-medium text-slate-600 hover:border-gray-400 disabled:opacity-50"
          >
            Use Company Currency
          </button>
          <button
            type="button"
            onClick={() => updateSetting("barcodeSettings", normalizeBarcodeSettings(null, currencySymbol))}
            className="flex h-9 items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 text-[13px] font-medium text-slate-600 hover:border-gray-400"
          >
            <RotateCcw size={13} />
            Reset
          </button>
          <button
            type="button"
            onClick={handleSaveDesign}
            disabled={saving}
            title="Save the current layout as a named, reusable design (working settings already save automatically)"
            className="flex h-9 items-center gap-1.5 rounded-lg bg-[#0146AD] px-4 text-[13px] font-medium text-white hover:bg-[#003f98] disabled:opacity-60"
          >
            <Save size={13} />
            {saving ? "Saving…" : "Save Design"}
          </button>
        </div>
      </div>
      <p className="px-1 text-[11px] text-gray-400">
        Changes you make here are saved automatically as your active working
        settings. Choose a saved design to load it, or "New Design" to start
        fresh. "Save Design" is separate: it stores a named, reusable design
        (updating the loaded one, or creating one when starting fresh).
      </p>

      {/* ── Elements | Canvas | Properties ──────────────────────────── */}
      <div className="grid gap-3 lg:grid-cols-[220px_1fr_320px]">
        {/* Elements */}
        <div className="rounded-xl border border-gray-200 bg-white">
          <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
            <span className="text-[12px] font-semibold uppercase tracking-wide text-slate-500">
              Elements
            </span>
            <button
              type="button"
              onClick={() => setModal({ mode: "create" })}
              aria-label="Add custom field"
              className="flex h-6 w-6 items-center justify-center rounded-full border border-gray-200 text-[#0146AD] hover:bg-blue-50"
            >
              <Plus size={13} />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setExpandedRow(null)}
            className={`flex w-full items-center px-4 py-2.5 text-left text-[13px] font-medium ${
              expandedRow === null
                ? "bg-blue-50 text-[#0146AD]"
                : "text-slate-600 hover:bg-gray-50"
            }`}
          >
            Label Setup
          </button>

          <div className="max-h-[420px] space-y-0.5 overflow-y-auto border-t border-gray-100 p-1.5">
            {[...systemRows, ...customRows].map((r) => (
              <div
                key={r.rowId}
                className={`flex items-center gap-2 rounded-lg px-2.5 py-2 ${
                  expandedRow === r.rowId ? "bg-blue-50" : "hover:bg-gray-50"
                }`}
              >
                <input
                  type="checkbox"
                  checked={r.checked}
                  onChange={r.onToggle}
                  className="h-3.5 w-3.5 shrink-0 rounded border-gray-300 accent-[#0146AD]"
                />
                <button
                  type="button"
                  onClick={() => setExpandedRow(r.rowId)}
                  className={`min-w-0 flex-1 truncate text-left text-[12.5px] ${
                    expandedRow === r.rowId ? "font-semibold text-[#0146AD]" : "text-slate-600"
                  }`}
                >
                  {r.label}
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Canvas */}
        <div className="flex flex-col rounded-xl border border-gray-200 bg-[#f0f1f4]">
          <div className="flex items-center justify-center gap-3 border-b border-gray-200 bg-white px-4 py-2">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(50, z - 10))}
              aria-label="Zoom out"
              className="flex h-7 w-7 items-center justify-center rounded-md border border-gray-300 text-slate-500 hover:border-gray-400"
            >
              <Minus size={13} />
            </button>
            <span className="w-10 text-center text-[12px] font-medium text-slate-600">
              {zoom}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(200, z + 10))}
              aria-label="Zoom in"
              className="flex h-7 w-7 items-center justify-center rounded-md border border-gray-300 text-slate-500 hover:border-gray-400"
            >
              <Plus size={13} />
            </button>
          </div>

          <div className="flex flex-1 items-center justify-center overflow-auto p-8">
            <div
              style={{ transform: `scale(${zoom / 100})` }}
              className="rounded-md bg-white p-4 shadow-sm transition-transform"
            >
              <BarcodeDesignLabel label={sampleLabel} settings={designer} />
            </div>
          </div>

          <div className="border-t border-gray-200 bg-white px-4 py-2 text-center text-[11px] text-gray-500">
            {designer.labelWidth} mm × {designer.labelHeight} mm · {designer.dpi} DPI ·{" "}
            {designer.columns} labels per row
          </div>
        </div>

        {/* Properties */}
        <div className="max-h-[600px] space-y-3 overflow-y-auto rounded-xl border border-gray-200 bg-white p-4">
          {selectedSystemRow || selectedCustomRow ? (
            <>
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-semibold uppercase tracking-wide text-slate-500">
                  {(selectedSystemRow ?? selectedCustomRow)!.label}
                </span>
                <button
                  type="button"
                  onClick={() => setExpandedRow(null)}
                  className="text-[11px] font-medium text-gray-400 hover:text-gray-600"
                >
                  Done
                </button>
              </div>

              {selectedSystemRow ? (
                <div className="space-y-3">
                  {selectedSystemRow.editsPrefix || selectedSystemRow.key === "cursymbol" ? (
                    <label className="flex flex-col gap-1 text-[12px] text-gray-500">
                      {selectedSystemRow.editsPrefix ? "Prefix text" : "Value"}
                      <input
                        type="text"
                        value={selectedSystemRow.field.label ?? ""}
                        onChange={(event) =>
                          patchField(selectedSystemRow.key, { label: event.target.value })
                        }
                        className="h-9 rounded-lg border border-gray-300 px-2 text-[13px] outline-none focus:border-[#0146AD]"
                      />
                    </label>
                  ) : null}
                  {/* cursymbol is spliced into the price line as a text prefix,
                      never drawn as its own node (see BarcodeDesignLabel.tsx /
                      zipBarcodeLabels.ts) — a position control for it would be
                      dead UI, so it's the one field row without one. */}
                  {selectedSystemRow.key !== "cursymbol" ? (
                    <PositionControls
                      value={selectedSystemRow.field}
                      onChange={(partial) => patchField(selectedSystemRow.key, partial)}
                    />
                  ) : null}
                  <AppearanceControls
                    fontSize={selectedSystemRow.field.fontSize}
                    fontFamily={selectedSystemRow.field.fontFamily ?? "Arial"}
                    color={selectedSystemRow.field.color ?? "#000000"}
                    italic={!!selectedSystemRow.field.italic}
                    weight={selectedSystemRow.field.weight ?? "normal"}
                    onChange={(partial) => patchField(selectedSystemRow.key, partial)}
                  />
                </div>
              ) : null}

              {selectedCustomRow ? (
                <div className="space-y-3">
                  <label className="flex flex-col gap-1 text-[12px] text-gray-500">
                    Value
                    <input
                      type="text"
                      value={selectedCustomRow.field.value}
                      onChange={(event) =>
                        patchCustom(selectedCustomRow.field.id, { value: event.target.value })
                      }
                      className="h-9 rounded-lg border border-gray-300 px-2 text-[13px] outline-none focus:border-[#0146AD]"
                    />
                  </label>
                  <PositionControls
                    value={selectedCustomRow.field}
                    onChange={(partial) => patchCustom(selectedCustomRow.field.id, partial)}
                  />
                  <AppearanceControls
                    fontSize={selectedCustomRow.field.fontSize}
                    fontFamily={selectedCustomRow.field.fontFamily ?? "Arial"}
                    color={selectedCustomRow.field.color ?? "#000000"}
                    italic={!!selectedCustomRow.field.italic}
                    weight={selectedCustomRow.field.weight ?? "normal"}
                    onChange={(partial) => patchCustom(selectedCustomRow.field.id, partial)}
                  />
                </div>
              ) : null}
            </>
          ) : (
            <>
              <div>
                <p className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-slate-500">
                  Size
                </p>
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {SIZE_PRESETS.map((preset) => (
                    <button
                      key={preset.key}
                      type="button"
                      onClick={() =>
                        patch({ labelWidth: preset.width, labelHeight: preset.height, unit: preset.unit })
                      }
                      className={`h-7 rounded-md border px-2 text-[11px] font-medium transition ${
                        matchedSizePreset?.key === preset.key
                          ? "border-[#0146AD] bg-[#0146AD] text-white"
                          : "border-gray-300 bg-white text-gray-600 hover:border-[#0146AD]"
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                  <span
                    className={`flex h-7 items-center rounded-md border px-2 text-[11px] font-medium ${
                      matchedSizePreset ? "border-gray-200 text-gray-400" : "border-[#0146AD] text-[#0146AD]"
                    }`}
                  >
                    Custom
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <NumberField
                    label="Width"
                    value={designer.labelWidth}
                    min={15}
                    max={120}
                    onChange={(labelWidth) => patch({ labelWidth })}
                  />
                  <NumberField
                    label="Height"
                    value={designer.labelHeight}
                    min={10}
                    max={80}
                    onChange={(labelHeight) => patch({ labelHeight })}
                  />
                  <label className="flex flex-col gap-1.5">
                    <span className="text-[12px] font-medium text-slate-600">Unit</span>
                    <select
                      value={designer.unit}
                      onChange={(event) =>
                        patch({ unit: event.target.value as BarcodeDesignerSettings["unit"] })
                      }
                      className="h-9 rounded-lg border border-gray-300 px-2 text-[13px] outline-none focus:border-[#0146AD]"
                    >
                      {UNIT_OPTIONS.map((unit) => (
                        <option key={unit} value={unit}>
                          {unit}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>

              <div className="border-t border-gray-100 pt-3">
                <p className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-slate-500">
                  Print Layout
                </p>
                <p className="mb-1.5 text-[12px] text-slate-600">
                  Labels per row: {designer.columns}
                </p>
                <input
                  type="range"
                  min={1}
                  max={4}
                  step={1}
                  value={designer.columns}
                  onChange={(event) =>
                    patch({ columns: Number(event.target.value) as 1 | 2 | 3 | 4 })
                  }
                  className="w-full accent-[#0146AD]"
                />
                <div className="mb-3 flex justify-between text-[11px] text-gray-400">
                  {COLUMN_OPTIONS.map((n) => (
                    <span key={n}>{n}</span>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <NumberField
                    label="Horizontal gap"
                    value={designer.gapHorizontal}
                    min={0}
                    max={20}
                    onChange={(gapHorizontal) => patch({ gapHorizontal })}
                  />
                  <NumberField
                    label="Vertical gap"
                    value={designer.gapVertical}
                    min={0}
                    max={20}
                    onChange={(gapVertical) => patch({ gapVertical })}
                  />
                </div>
              </div>

              <div className="border-t border-gray-100 pt-3">
                <p className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-slate-500">
                  Printer
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {DPI_OPTIONS.map((option) => (
                    <button
                      key={option.key}
                      type="button"
                      onClick={() => patch({ dpi: option.key })}
                      className={`rounded-lg border px-3 py-2 text-left transition ${
                        designer.dpi === option.key
                          ? "border-[#0146AD] bg-blue-50"
                          : "border-gray-200 hover:border-gray-300"
                      }`}
                    >
                      <p
                        className={`text-[13px] font-semibold ${
                          designer.dpi === option.key ? "text-[#0146AD]" : "text-slate-700"
                        }`}
                      >
                        {option.key} DPI
                      </p>
                      <p className="text-[11px] text-gray-500">{option.label}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="border-t border-gray-100 pt-3">
                <p className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-slate-500">
                  Behavior
                </p>
                <label className="flex items-center gap-2 text-[12px] text-slate-600">
                  <input
                    type="checkbox"
                    checked={designer.autoAlign}
                    onChange={() => patch({ autoAlign: !designer.autoAlign })}
                    className="h-4 w-4 rounded border-gray-300 accent-[#0146AD]"
                  />
                  Auto align objects when label size changes
                </label>
              </div>

              <div className="border-t border-gray-100 pt-3">
                <p className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-slate-500">
                  Barcode
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <NumberField
                    label="Bar Height (px)"
                    value={designer.barHeight}
                    min={8}
                    max={160}
                    onChange={(barHeight) => patch({ barHeight })}
                  />
                  <NumberField
                    label="Module Width (px)"
                    value={designer.moduleWidth}
                    min={0.4}
                    max={8}
                    step={0.1}
                    onChange={(moduleWidth) => patch({ moduleWidth })}
                  />
                </div>
                <label className="mt-2 flex items-center gap-2 text-[12px] text-slate-600">
                  <input
                    type="checkbox"
                    checked={designer.showText}
                    onChange={() => patch({ showText: !designer.showText })}
                    className="h-4 w-4 rounded border-gray-300 accent-[#0146AD]"
                  />
                  Show code text under barcode
                </label>
              </div>

              <Accordion title="Margins (mm)" defaultOpen={false}>
                <div className="grid grid-cols-2 gap-2">
                  <NumberField
                    label="Top"
                    value={designer.margins.top}
                    min={0}
                    max={20}
                    onChange={(top) => patch({ margins: { ...designer.margins, top } })}
                  />
                  <NumberField
                    label="Bottom"
                    value={designer.margins.bottom}
                    min={0}
                    max={20}
                    onChange={(bottom) => patch({ margins: { ...designer.margins, bottom } })}
                  />
                  <NumberField
                    label="Left"
                    value={designer.margins.left}
                    min={0}
                    max={20}
                    onChange={(left) => patch({ margins: { ...designer.margins, left } })}
                  />
                  <NumberField
                    label="Right"
                    value={designer.margins.right}
                    min={0}
                    max={20}
                    onChange={(right) => patch({ margins: { ...designer.margins, right } })}
                  />
                </div>
              </Accordion>

              <Accordion title="Logo" defaultOpen={false}>
                <div>
                  <label className="flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#0146AD] text-[13px] font-medium text-[#0146AD] hover:bg-blue-50">
                    <Upload size={14} />
                    Upload logo
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(event) => handleLogoUpload(event.target.files?.[0] ?? null)}
                    />
                  </label>
                  {designer.logoUrl ? (
                    <div className="mt-3 flex items-center gap-3">
                      <img
                        src={designer.logoUrl}
                        alt="Logo preview"
                        className="h-10 w-auto rounded border border-gray-200"
                      />
                      <button
                        type="button"
                        onClick={() => patch({ logoUrl: null })}
                        className="text-[12px] font-medium text-red-600 hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  ) : null}
                </div>
              </Accordion>
            </>
          )}
        </div>
      </div>

      {modal ? (
        <BarcodeFieldModal
          modal={modal}
          designer={designer}
          addableKeys={ADDABLE_SYSTEM_FIELD_KEYS.filter(
            (key) => !designer.activeFields.includes(key),
          )}
          onClose={() => setModal(null)}
          onCreate={createCustom}
          onAddSystemField={addSystemField}
          onSwapField={swapField}
          onSwapToCustom={swapToCustom}
          onPatchField={patchField}
          onPatchCustom={patchCustom}
        />
      ) : null}
    </div>
  );
}
