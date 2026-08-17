// Barcode label designer — persisted per-tenant under
// print_settings.barcode_settings.barcode_panel (see backend
// schemas/printSettingsSchema.py BARCODE_KEYS).
//
// The designer controls four things:
//   1. Content fields  — which lines appear on the label (see BarcodeContentFieldKey)
//   2. Label size/grid — physical label size + how many labels per row
//   3. Barcode visuals — bar height, module width, code text visibility
//   4. Barcode type    — symbology (Code 39, Code 128 subset B, EAN-13 —
//      see utils/barcode.ts encodeBarcode; anything else falls back to
//      Code 39)

export type BarcodeContentFieldKey =
  | "cursymbol"
  | "companyName"
  | "name"
  | "code"
  | "price"
  | "batchNo"
  | "packDate"
  | "expiry";

/** Font weight choices offered in each field's "Weight" panel — see
 * WEIGHT_OPTIONS for the CSS font-weight each one maps to. */
export type FieldWeight = "light" | "normal" | "medium" | "semibold" | "bold";

export type BarcodeContentFieldSetting = {
  /** Whether this line/value is rendered on the label. */
  visible: boolean;
  /** Font size in px (at print scale). */
  fontSize: number;
  /** Static literal text tied to this field — e.g. the currency symbol
   * ("AED") for `cursymbol`, or the printed prefix ("Pack Dt:", "Exp Dt:")
   * for `packDate`/`expiry`. Empty/undefined for fields whose value always
   * comes from the product/company record (name, code, price...). */
  label?: string;
  /** For packDate/expiry: whether the `label` prefix text prints ahead of
   * the date value. Lets "Pack Dt:" be toggled independently of the date
   * value itself, matching the Barcode Fields table's separate "Pack" /
   * "Expiry" rows. */
  showLabel?: boolean;
  /** Manual position, in mm from the label's top-left corner. When either
   * is set, this field is pulled out of the normal top-to-bottom stack and
   * drawn at this exact spot instead — the "Align and Inclination" style
   * positioning from the Designer tab. Leave both unset to keep the field
   * in the automatic flow layout. */
  x?: number;
  y?: number;
  /** Text alignment when manually positioned. */
  align?: "left" | "center" | "right";
  /** Rotation in degrees, applied around the field's anchor point. */
  rotation?: number;
  /** Font family — see FONT_FAMILY_OPTIONS. */
  fontFamily?: string;
  /** Text color as a hex string, e.g. "#000000". */
  color?: string;
  /** Italic vs upright text style. */
  italic?: boolean;
  /** Font weight — see WEIGHT_OPTIONS. */
  weight?: FieldWeight;
};

export type BarcodeDesignerSettings = {
  /** Symbology used when encoding label barcodes. */
  barcodeType: "code39";
  /** Bar height in px. */
  barHeight: number;
  /** Width of one narrow module in px (Code 39 wide elements = 2x). */
  moduleWidth: number;
  /** Show the human-readable code/text beneath the barcode. */
  showText: boolean;
  /** Label width in mm (drives print size; 1mm ≈ 3.78px @96dpi). */
  labelWidth: number;
  /** Label height in mm. */
  labelHeight: number;
  /** Labels per row on the printed sheet. */
  columns: 1 | 2 | 3 | 4;
  /** Display unit for the size fields in the UI (storage stays mm). */
  unit: "mm" | "cm" | "in";
  /** Re-flow existing field positions when label size changes. */
  autoAlign: boolean;
  /** Gap between labels on the printed sheet, in mm. */
  gapHorizontal: number;
  gapVertical: number;
  /** Page margins in mm. */
  margins: { top: number; bottom: number; left: number; right: number };
  /** Logo image as a data URL, or null when none uploaded. */
  logoUrl: string | null;
  /** Content lines rendered on each label. */
  fields: Record<BarcodeContentFieldKey, BarcodeContentFieldSetting>;
  /** User-created fields (Barcode Fields tab "Create" button) — arbitrary
   * name/value pairs printed as a static text line, independent of the 9
   * fixed system fields above. */
  customFields: CustomBarcodeField[];
};

export type CustomBarcodeField = {
  id: string;
  /** Display name shown in the Field Name column / on the label. */
  name: string;
  /** Literal text printed on the label (this version only supports static
   * custom fields — no per-product mapping). */
  value: string;
  visible: boolean;
  fontSize: number;
  x?: number;
  y?: number;
  align?: "left" | "center" | "right";
  rotation?: number;
  /** Font family — see FONT_FAMILY_OPTIONS. */
  fontFamily?: string;
  /** Text color as a hex string, e.g. "#000000". */
  color?: string;
  /** Italic vs upright text style. */
  italic?: boolean;
  /** Font weight — see WEIGHT_OPTIONS. */
  weight?: FieldWeight;
};

/** A single label's data — the union of fields a label can render. */
export type BarcodeLabelData = {
  name?: string;
  code?: string | null;
  barcode?: string | null;
  /** Symbology for this specific label's barcode (Code39/Code128/EAN13),
   * normally the product's own barcode_type. Falls back to Code 39 when
   * absent, matching this codebase's original default. */
  barcodeType?: string | null;
  price?: number | string | null;
  companyName?: string | null;
  /** Batch number — present only on a BATCH label (see printBatchLabels /
   * printBarcodeLabelsForPurchase). Absent on a plain PRODUCT label. */
  batchNo?: string | null;
  packDate?: string | null;
  expiry?: string | null;
};

/** Physical print scale: 1mm ≈ 3.78 CSS px at 96dpi. */
export const MM_TO_PX = 3.779528;

/** Font choices offered in each field's Appearance panel. */
export const FONT_FAMILY_OPTIONS = [
  "Arial",
  "Helvetica",
  "Times New Roman",
  "Courier New",
  "Georgia",
  "Verdana",
] as const;

/** Weight choices offered in each field's Weight panel, and the CSS
 * font-weight number each maps to. Both the on-screen/print renderer
 * (BarcodeDesignLabel.tsx) and the ZIP/PNG export (zipBarcodeLabels.ts)
 * read this same table via weightToCss so the two outputs stay in sync. */
export const WEIGHT_OPTIONS: { key: FieldWeight; label: string; css: number }[] = [
  { key: "light", label: "Light", css: 300 },
  { key: "normal", label: "Norm", css: 400 },
  { key: "medium", label: "Med", css: 500 },
  { key: "semibold", label: "Semi", css: 600 },
  { key: "bold", label: "Bold", css: 700 },
];

export function weightToCss(weight: FieldWeight | undefined): number {
  return WEIGHT_OPTIONS.find((option) => option.key === weight)?.css ?? 400;
}

export const defaultBarcodeSettings: BarcodeDesignerSettings = {
  barcodeType: "code39",
  barHeight: 40,
  moduleWidth: 1.6,
  showText: true,
  labelWidth: 38,
  labelHeight: 22,
  columns: 3,
  unit: "mm",
  autoAlign: false,
  gapHorizontal: 0,
  gapVertical: 0,
  margins: { top: 2, bottom: 2, left: 2, right: 2 },
  logoUrl: null,
  fields: {
    // fontFamily/color/italic/weight below are rendering defaults chosen to
    // match what each field looked like before these controls existed (see
    // BarcodeDesignLabel.tsx / zipBarcodeLabels.ts) — e.g. `code` keeps a
    // monospace-ish family since it previously always rendered with the
    // Tailwind `font-mono` class, and `name`/`price` keep their old
    // semibold/medium weight instead of a flat "normal".
    cursymbol: {
      visible: true,
      fontSize: 8,
      label: "AED",
      fontFamily: "Arial",
      color: "#000000",
      italic: false,
      weight: "bold",
    },
    companyName: {
      visible: false,
      fontSize: 8,
      // Gray (Tailwind gray-600), not black — matches the `text-gray-600`
      // class this field rendered with before Color became configurable.
      fontFamily: "Arial",
      color: "#4B5563",
      italic: false,
      weight: "normal",
    },
    name: {
      visible: true,
      fontSize: 9,
      fontFamily: "Arial",
      color: "#000000",
      italic: false,
      weight: "semibold",
    },
    code: {
      visible: true,
      fontSize: 9,
      fontFamily: "Courier New",
      color: "#000000",
      italic: false,
      weight: "normal",
    },
    price: {
      visible: true,
      fontSize: 9,
      label: "",
      fontFamily: "Arial",
      color: "#000000",
      italic: false,
      weight: "medium",
    },
    batchNo: {
      visible: false,
      fontSize: 7,
      label: "Batch:",
      showLabel: true,
      fontFamily: "Arial",
      color: "#000000",
      italic: false,
      weight: "normal",
    },
    packDate: {
      visible: false,
      fontSize: 7,
      label: "Pack Dt:",
      showLabel: true,
      fontFamily: "Arial",
      color: "#000000",
      italic: false,
      weight: "normal",
    },
    expiry: {
      visible: false,
      fontSize: 7,
      label: "Exp. Dt:",
      showLabel: true,
      fontFamily: "Arial",
      color: "#000000",
      italic: false,
      weight: "normal",
    },
  },
  customFields: [],
};

/** Deep-merge persisted/partial settings over the defaults (runtime safety). */
export function normalizeBarcodeSettings(
  raw: Partial<BarcodeDesignerSettings> | null | undefined,
): BarcodeDesignerSettings {
  if (!raw) return defaultBarcodeSettings;

  const keys = Object.keys(
    defaultBarcodeSettings.fields,
  ) as BarcodeContentFieldKey[];

  return {
    ...defaultBarcodeSettings,
    ...raw,
    fields: Object.fromEntries(
      keys.map((key) => [
        key,
        { ...defaultBarcodeSettings.fields[key], ...raw.fields?.[key] },
      ]),
    ) as BarcodeDesignerSettings["fields"],
    customFields: Array.isArray(raw.customFields) ? raw.customFields : [],
    margins: { ...defaultBarcodeSettings.margins, ...raw.margins },
  };
}

/** Named label-size presets shown in the Barcode Preview tab dropdown.
 * Selecting one patches the shared designer settings (labelWidth/Height,
 * columns, and which fields are visible) — same settings object the
 * Designer tab edits, so tweaking anything afterward just makes it a
 * one-off "custom" variant rather than a locked preset. */
export type LabelPreset = {
  key: string;
  label: string;
  settings: Omit<Partial<BarcodeDesignerSettings>, "fields"> & {
    fields?: Partial<{
      [K in BarcodeContentFieldKey]: Partial<BarcodeContentFieldSetting>;
    }>;
  };
};

export const LABEL_PRESETS: LabelPreset[] = [
  {
    key: "2x1_standard",
    label: "2 x 1 Standard",
    settings: {
      labelWidth: 50.8,
      labelHeight: 25.4,
      columns: 3,
      fields: {
        packDate: { visible: false },
        expiry: { visible: false },
      },
    },
  },
  {
    key: "4x2_standard",
    label: "4 x 2 Standard",
    settings: {
      labelWidth: 101.6,
      labelHeight: 50.8,
      columns: 2,
      fields: {
        packDate: { visible: false },
        expiry: { visible: false },
      },
    },
  },
  {
    key: "4x2_standard_packing",
    label: "4 x 2 Standard with Packing Details",
    settings: {
      labelWidth: 101.6,
      labelHeight: 50.8,
      columns: 2,
      fields: {
        batchNo: { visible: true },
        packDate: { visible: true },
        expiry: { visible: true },
      },
    },
  },
];

/** Applies a preset on top of the current settings (shallow field-level
 * merge so unrelated fields like name/code/price are untouched). */
export function applyLabelPreset(
  current: BarcodeDesignerSettings,
  preset: LabelPreset,
): BarcodeDesignerSettings {
  const { fields: presetFields, ...rest } = preset.settings;
  return {
    ...current,
    ...rest,
    fields: {
      ...current.fields,
      ...(presetFields
        ? Object.fromEntries(
            Object.entries(presetFields).map(([key, value]) => [
              key,
              { ...current.fields[key as BarcodeContentFieldKey], ...value },
            ]),
          )
        : {}),
    } as BarcodeDesignerSettings["fields"],
  };
}

/** Detects which preset (if any) the current settings match, for showing
 * the right dropdown value. Returns null when settings have drifted from
 * every known preset (i.e. user hand-tuned things in the Designer tab). */
export function matchLabelPreset(
  settings: BarcodeDesignerSettings,
): string | null {
  for (const preset of LABEL_PRESETS) {
    const { labelWidth, labelHeight, columns } = preset.settings;
    if (
      (labelWidth === undefined || labelWidth === settings.labelWidth) &&
      (labelHeight === undefined || labelHeight === settings.labelHeight) &&
      (columns === undefined || columns === settings.columns)
    ) {
      const fieldsMatch = Object.entries(preset.settings.fields ?? {}).every(
        ([key, value]) =>
          value?.visible === undefined ||
          value.visible ===
            settings.fields[key as BarcodeContentFieldKey].visible,
      );
      if (fieldsMatch) return preset.key;
    }
  }
  return null;
}
