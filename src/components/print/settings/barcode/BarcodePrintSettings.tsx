import { useEffect, useState } from "react";
import { ChevronDown, ChevronUp, Plus, RotateCcw, Save, Sliders, Upload } from "lucide-react";
import toast from "react-hot-toast";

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
  defaultBarcodeSettings,
  DPI_OPTIONS,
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
  const designer = normalizeBarcodeSettings(settings.barcodeSettings);
  const [expandedRow, setExpandedRow] = useState<string | null>(null);
  const [modal, setModal] = useState<ModalState | null>(null);

  const [templates, setTemplates] = useState<PrintTemplateRecord[]>([]);
  const [loadedTemplateId, setLoadedTemplateId] = useState<number | null>(null);
  const [designName, setDesignName] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getPrintTemplates({ print_type: "barcode", print_mode: "barcode" })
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
    updateSetting("barcodeSettings", normalizeBarcodeSettings(template.settings as Partial<BarcodeDesignerSettings>));
    setLoadedTemplateId(template.id);
    setDesignName(template.template_name);
  };

  const handleCreateNew = () => {
    setLoadedTemplateId(null);
    setDesignName("");
    updateSetting("barcodeSettings", defaultBarcodeSettings);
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
          print_mode: "barcode",
          settings: designer,
        });
        setLoadedTemplateId(res.data?.data?.id ?? null);
        toast.success("Design saved");
      }
      const refreshed = await getPrintTemplates({ print_type: "barcode", print_mode: "barcode" });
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

  return (
    <div className="space-y-4">
      {/* ── Header ───────────────────────────────────────────────────── */}
      <div className="rounded-xl border border-gray-200 bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-[15px] font-semibold text-slate-700">
            Barcode label designer
          </h3>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setExpandedRow("__hint__")}
              title="Set position/align/rotation per field in Contents to show"
              className="flex h-9 items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 text-[13px] font-medium text-slate-600 hover:border-[#2f73d8] hover:text-[#2f73d8]"
            >
              <Sliders size={13} />
              Design
            </button>
            <button
              type="button"
              onClick={() => updateSetting("barcodeSettings", defaultBarcodeSettings)}
              className="flex h-9 items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 text-[13px] font-medium text-slate-600 hover:border-[#2f73d8] hover:text-[#2f73d8]"
            >
              <RotateCcw size={13} />
              Reset
            </button>
            <button
              type="button"
              onClick={handleSaveDesign}
              disabled={saving}
              className="flex h-9 items-center gap-1.5 rounded-lg bg-[#2f73d8] px-4 text-[13px] font-medium text-white hover:bg-[#255fb3] disabled:opacity-60"
            >
              <Save size={13} />
              {saving ? "Saving…" : "Save design"}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-1 min-w-[200px] flex-col gap-1 text-[12px] text-gray-500">
            Load saved design
            <select
              value={loadedTemplateId ?? ""}
              onChange={(event) => handleLoadDesign(event.target.value)}
              className="h-10 rounded-lg border border-gray-300 px-3 text-[13px] outline-none focus:border-[#0146AD]"
            >
              <option value="">Select saved design...</option>
              {templates.map((template) => (
                <option key={template.id} value={template.id}>
                  {template.template_name}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={handleCreateNew}
            className="flex h-10 items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 text-[13px] font-medium text-slate-600 hover:border-[#2f73d8] hover:text-[#2f73d8]"
          >
            <Plus size={14} />
            Create new
          </button>
          <label className="flex flex-1 min-w-[220px] flex-col gap-1 text-[12px] text-gray-500">
            Design name
            <input
              type="text"
              value={designName}
              onChange={(event) => setDesignName(event.target.value)}
              placeholder="Name for this layout"
              className="h-10 rounded-lg border border-gray-300 px-3 text-[13px] outline-none focus:border-[#0146AD]"
            />
          </label>
        </div>
        <p className="mt-2 text-[11px] text-gray-500">
          Choose a saved design to edit, or click "Create new" to start fresh.
          Enter a name and click Save design. Saving while a design is loaded
          updates that record; when starting fresh, Save creates a new record.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[2fr_3fr]">
        {/* ── Left column: settings accordions ──────────────────────── */}
        <div className="space-y-4">
          <Accordion title="Layout">
            <div className="space-y-4">
              <div>
                <p className="mb-2 text-[12px] font-medium text-slate-600">
                  Columns per row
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
                  className="w-full accent-[#2f73d8]"
                />
                <div className="mt-1 flex justify-between text-[11px] text-gray-400">
                  {COLUMN_OPTIONS.map((n) => (
                    <span key={n}>{n}</span>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-2 text-[12px] font-medium text-slate-600">
                  Label size
                </p>
                <div className="grid gap-3 sm:grid-cols-3">
                  <NumberField
                    label="Width (mm)"
                    value={designer.labelWidth}
                    min={15}
                    max={120}
                    onChange={(labelWidth) => patch({ labelWidth })}
                  />
                  <NumberField
                    label="Height (mm)"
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

              <div>
                <p className="mb-2 text-[12px] font-medium text-slate-600">
                  Printer resolution
                </p>
                <div className="flex gap-3">
                  {DPI_OPTIONS.map((option) => (
                    <label
                      key={option.key}
                      className="flex items-center gap-1.5 text-[12px] text-slate-600"
                    >
                      <input
                        type="radio"
                        name="barcodeDpi"
                        checked={designer.dpi === option.key}
                        onChange={() => patch({ dpi: option.key })}
                        className="h-4 w-4 accent-[#2f73d8]"
                      />
                      {option.label}
                    </label>
                  ))}
                </div>
                <p className="mt-1 text-[11px] text-gray-400">
                  Matches your label printer's hardware DPI so on-screen sizing
                  lines up with what actually prints.
                </p>
              </div>

              <label className="flex items-center gap-2 text-[12px] text-slate-600">
                <input
                  type="checkbox"
                  checked={designer.autoAlign}
                  onChange={() => patch({ autoAlign: !designer.autoAlign })}
                  className="h-4 w-4 rounded border-gray-300 accent-[#2f73d8]"
                />
                Auto align objects on label size change
              </label>

              <div>
                <p className="mb-2 text-[12px] font-medium text-slate-600">
                  Gap between stickers (list &amp; print)
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <NumberField
                    label="Horizontal (mm)"
                    value={designer.gapHorizontal}
                    min={0}
                    max={20}
                    onChange={(gapHorizontal) => patch({ gapHorizontal })}
                  />
                  <NumberField
                    label="Vertical (mm)"
                    value={designer.gapVertical}
                    min={0}
                    max={20}
                    onChange={(gapVertical) => patch({ gapVertical })}
                  />
                </div>
              </div>

              <div className="border-t border-gray-100 pt-4">
                <p className="mb-2 text-[12px] font-medium text-slate-600">
                  Barcode
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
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
                <label className="mt-3 flex items-center gap-2 text-[12px] text-slate-600">
                  <input
                    type="checkbox"
                    checked={designer.showText}
                    onChange={() => patch({ showText: !designer.showText })}
                    className="h-4 w-4 rounded border-gray-300 accent-[#2f73d8]"
                  />
                  Show code text under barcode
                </label>
              </div>
            </div>
          </Accordion>

          <Accordion title="Margins (mm)">
            <div className="grid gap-3 sm:grid-cols-2">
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

          <Accordion title="Logo">
            <div>
              <label className="flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#2f73d8] text-[13px] font-medium text-[#2f73d8] hover:bg-blue-50">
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

          <Accordion
            title="Contents to show"
            action={
              <button
                type="button"
                onClick={() => setModal({ mode: "create" })}
                aria-label="Add custom field"
                className="flex h-7 w-7 items-center justify-center rounded-full border border-gray-200 text-[#0146AD] hover:bg-blue-50"
              >
                <Plus size={14} />
              </button>
            }
          >
            <p className="mb-1 text-[11px] text-gray-500">
              Select which active fields to render on this specific label layout.
            </p>
            <p className="mb-3 text-[11px] text-gray-500">
              Select which details appear on the label. Use Align and
              Inclination (in each row) to position text and barcode
              relative to the anchor point.
            </p>

            <div className="space-y-2">
              {buildFieldRows(designer.activeFields).map(({ key, row, editsPrefix }) => {
                const field = designer.fields[key];
                const rowId = `${key}-${row}`;
                const checked = editsPrefix ? !!field.showLabel : field.visible;
                const expanded = expandedRow === rowId;
                const canHaveValue = editsPrefix || key === "cursymbol";

                return (
                  <div key={rowId} className="rounded-lg border border-gray-200 bg-[#fafafa]">
                    <div className="flex items-center justify-between px-4 py-2.5">
                      <label className="flex items-center gap-3 text-[13px] font-medium text-slate-700">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            editsPrefix
                              ? patchField(key, { showLabel: !field.showLabel })
                              : patchField(key, { visible: !field.visible })
                          }
                          className="h-4 w-4 rounded border-gray-300 accent-[#2f73d8]"
                        />
                        {row}
                      </label>
                      <button
                        type="button"
                        onClick={() => setExpandedRow(expanded ? null : rowId)}
                        aria-label={`Toggle ${row} settings`}
                        className="text-gray-400 hover:text-gray-600"
                      >
                        <ChevronDown
                          size={16}
                          className={`transition-transform ${expanded ? "rotate-180" : ""}`}
                        />
                      </button>
                    </div>

                    {expanded ? (
                      <div className="space-y-3 border-t border-gray-200 px-4 py-3">
                        {canHaveValue ? (
                          <label className="flex flex-col gap-1 text-[12px] text-gray-500">
                            {editsPrefix ? "Prefix text" : "Value"}
                            <input
                              type="text"
                              value={field.label ?? ""}
                              onChange={(event) => patchField(key, { label: event.target.value })}
                              className="h-8 w-40 rounded-lg border border-gray-300 px-2 text-[12px] outline-none focus:border-[#0146AD]"
                            />
                          </label>
                        ) : null}
                        {/* cursymbol is never drawn as its own node — it's only ever
                            spliced into the price line as a text prefix (see
                            BarcodeDesignLabel.tsx / zipBarcodeLabels.ts), so a
                            standalone position/rotation control for it would be
                            dead UI: it'd change nothing on the label. Its Appearance/
                            Style/Weight controls below are similarly inert for now —
                            the price line renders with the price field's own style. */}
                        {key !== "cursymbol" ? (
                          <PositionControls value={field} onChange={(partial) => patchField(key, partial)} />
                        ) : null}
                        <AppearanceControls
                          fontSize={field.fontSize}
                          fontFamily={field.fontFamily ?? "Arial"}
                          color={field.color ?? "#000000"}
                          italic={!!field.italic}
                          weight={field.weight ?? "normal"}
                          onChange={(partial) => patchField(key, partial)}
                        />
                      </div>
                    ) : null}
                  </div>
                );
              })}

              {designer.customFields.map((field) => {
                const rowId = `custom-${field.id}`;
                const expanded = expandedRow === rowId;

                return (
                  <div key={rowId} className="rounded-lg border border-gray-200 bg-[#fafafa]">
                    <div className="flex items-center justify-between px-4 py-2.5">
                      <label className="flex items-center gap-3 text-[13px] font-medium text-slate-700">
                        <input
                          type="checkbox"
                          checked={field.visible}
                          onChange={() => patchCustom(field.id, { visible: !field.visible })}
                          className="h-4 w-4 rounded border-gray-300 accent-[#2f73d8]"
                        />
                        {field.name}
                      </label>
                      <button
                        type="button"
                        onClick={() => setExpandedRow(expanded ? null : rowId)}
                        aria-label={`Toggle ${field.name} settings`}
                        className="text-gray-400 hover:text-gray-600"
                      >
                        <ChevronDown
                          size={16}
                          className={`transition-transform ${expanded ? "rotate-180" : ""}`}
                        />
                      </button>
                    </div>

                    {expanded ? (
                      <div className="space-y-3 border-t border-gray-200 px-4 py-3">
                        <label className="flex flex-col gap-1 text-[12px] text-gray-500">
                          Value
                          <input
                            type="text"
                            value={field.value}
                            onChange={(event) => patchCustom(field.id, { value: event.target.value })}
                            className="h-8 w-40 rounded-lg border border-gray-300 px-2 text-[12px] outline-none focus:border-[#0146AD]"
                          />
                        </label>
                        <PositionControls value={field} onChange={(partial) => patchCustom(field.id, partial)} />
                        <AppearanceControls
                          fontSize={field.fontSize}
                          fontFamily={field.fontFamily ?? "Arial"}
                          color={field.color ?? "#000000"}
                          italic={!!field.italic}
                          weight={field.weight ?? "normal"}
                          onChange={(partial) => patchCustom(field.id, partial)}
                        />
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </Accordion>
        </div>

        {/* ── Right column: preview ──────────────────────────────────── */}
        <div className="h-fit rounded-xl border border-gray-200 bg-white p-5 lg:sticky lg:top-4">
          <h4 className="mb-3 text-[13px] font-semibold text-slate-700">Preview</h4>
          <div className="flex items-center justify-center rounded-lg bg-[#fafafa] p-6">
            <BarcodeDesignLabel label={sampleLabel} settings={designer} />
          </div>
          <p className="mt-3 text-[11px] text-gray-500">
            {designer.labelWidth}mm × {designer.labelHeight}mm · {designer.columns} per row ·
            symbology set per product
          </p>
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
