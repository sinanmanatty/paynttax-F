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
  | "companyLocalName"
  | "name"
  | "itemLocalName"
  | "itemCode"
  | "unit"
  | "manufacturer"
  | "category"
  | "code"
  | "price"
  | "taxExclusiveRate"
  | "minSellingRate"
  | "maxSellingRate"
  | "batchNo"
  | "packDate"
  | "expiry";

/** System fields addable/removable via the Barcode Fields tab's Create
 * dropdown (everything except `cursymbol`, which stays a fixed default row
 * like the reference app — it never appears in that app's Field dropdown
 * either). Order here is the dropdown's display order. */
export const ADDABLE_SYSTEM_FIELD_KEYS: Exclude<
  BarcodeContentFieldKey,
  "cursymbol"
>[] = [
  "companyName",
  "companyLocalName",
  "name",
  "itemLocalName",
  "itemCode",
  "unit",
  "manufacturer",
  "category",
  "code",
  "taxExclusiveRate",
  "price",
  "minSellingRate",
  "maxSellingRate",
  "packDate",
  "expiry",
  "batchNo",
];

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
  /** Target printer resolution in DPI — drives the mm-to-px conversion for
   * on-screen preview sizing and the ZIP/PNG export (see mmToPx below).
   * 203 DPI covers standard thermal label printers; 300 DPI is for
   * high-resolution thermal printers. Settings saved before this field
   * existed fall back to 203 via normalizeBarcodeSettings. */
  dpi: 203 | 300;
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
  /** Per-field style/config for every possible system field, keyed by
   * BarcodeContentFieldKey — always fully populated (see
   * normalizeBarcodeSettings) regardless of whether a field is currently
   * active. Holds appearance even for fields the user has removed, so
   * re-adding one via the Fields tab restores its old styling. */
  fields: Record<BarcodeContentFieldKey, BarcodeContentFieldSetting>;
  /** Which system fields are currently shown as rows in the Barcode Fields
   * tab / eligible to print (in display order). `cursymbol` is a fixed
   * default row and is never listed here — see ADDABLE_SYSTEM_FIELD_KEYS.
   * A field's `fields[key].visible` is the actual print gate; this array is
   * what drives the Fields tab's add/remove UI and keeps it in sync with
   * `visible` (added → visible:true, removed → visible:false). */
  activeFields: BarcodeContentFieldKey[];
  /** User-created fields (Barcode Fields tab "Create" button, "Custom"
   * option) — arbitrary name/value pairs printed as a static text line,
   * independent of the system fields above. */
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
  /** Item's local/native-language name — product_model.local_name. */
  itemLocalName?: string | null;
  /** Item code (SKU) as its own printed line — distinct from `code`/
   * `barcode` below, which drive the human-readable text under the bars. */
  itemCode?: string | null;
  /** Unit of measure, manufacturer and category names from the product record. */
  unitName?: string | null;
  manufacturerName?: string | null;
  categoryName?: string | null;
  code?: string | null;
  barcode?: string | null;
  /** Symbology for this specific label's barcode (Code39/Code128/EAN13),
   * normally the product's own barcode_type. Falls back to Code 39 when
   * absent, matching this codebase's original default. */
  barcodeType?: string | null;
  price?: number | string | null;
  taxExclusiveRate?: number | string | null;
  minSellingRate?: number | string | null;
  maxSellingRate?: number | string | null;
  companyName?: string | null;
  companyLocalName?: string | null;
  /** Batch number — present only on a BATCH label (see printBatchLabels /
   * printBarcodeLabelsForPurchase). Absent on a plain PRODUCT label. */
  batchNo?: string | null;
  packDate?: string | null;
  expiry?: string | null;
};

/** Physical print scale: 1mm ≈ 3.78 CSS px at 96dpi. Retained as a
 * legacy/reference constant — actual rendering uses mmToPx(mm, dpi)
 * below, which honors the label's configured Printer Resolution
 * (203/300 DPI) instead of assuming a 96dpi desktop screen. */
export const MM_TO_PX = 3.779528;

/** Converts millimeters to CSS px at the given printer DPI (dpi/25.4 px
 * per mm — the same math MM_TO_PX used for 96dpi, generalized to any
 * DPI). Used by BarcodeDesignLabel.tsx (on-screen preview/print) and
 * zipBarcodeLabels.ts (ZIP/PNG export) so both stay in sync with the
 * selected Printer Resolution. */
export function mmToPx(mm: number, dpi: number = 203): number {
  return mm * (dpi / 25.4);
}

/** Options offered by the Layout panel's "Printer Resolution" control. */
export const DPI_OPTIONS: { key: 203 | 300; label: string }[] = [
  { key: 203, label: "203 DPI (Standard Thermal)" },
  { key: 300, label: "300 DPI (High Res)" },
];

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
  dpi: 203,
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
      // Empty on purpose: the tenant's company currency is seeded by
      // normalizeBarcodeSettings(raw, currencySymbol). A hard-coded symbol here
      // printed the wrong currency for every non-AED tenant. Saved designs keep
      // whatever label they stored.
      label: "",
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
    companyLocalName: {
      visible: false,
      fontSize: 8,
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
    itemLocalName: {
      visible: false,
      fontSize: 9,
      fontFamily: "Arial",
      color: "#000000",
      italic: false,
      weight: "normal",
    },
    itemCode: {
      visible: false,
      fontSize: 8,
      fontFamily: "Courier New",
      color: "#000000",
      italic: false,
      weight: "normal",
    },
    unit: {
      visible: false,
      fontSize: 8,
      fontFamily: "Arial",
      color: "#000000",
      italic: false,
      weight: "normal",
    },
    manufacturer: {
      visible: false,
      fontSize: 7,
      fontFamily: "Arial",
      color: "#000000",
      italic: false,
      weight: "normal",
    },
    category: {
      visible: false,
      fontSize: 7,
      fontFamily: "Arial",
      color: "#000000",
      italic: false,
      weight: "normal",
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
    taxExclusiveRate: {
      visible: false,
      fontSize: 9,
      fontFamily: "Arial",
      color: "#000000",
      italic: false,
      weight: "medium",
    },
    minSellingRate: {
      visible: false,
      fontSize: 9,
      fontFamily: "Arial",
      color: "#000000",
      italic: false,
      weight: "medium",
    },
    maxSellingRate: {
      visible: false,
      fontSize: 9,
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
  // Legacy fixed-row set (pre-redesign) — every settings object saved before
  // the dropdown-driven Fields tab existed effectively had exactly these 7
  // active (cursymbol was, and still is, a separate fixed default row not
  // tracked in activeFields). Used as both the default for brand-new
  // settings and the migration fallback for old saved ones in
  // normalizeBarcodeSettings below.
  activeFields: ["companyName", "name", "code", "price", "batchNo", "packDate", "expiry"],
  customFields: [],
};

/** Deep-merge persisted/partial settings over the defaults (runtime safety).
 * Also migrates pre-redesign settings that have no `activeFields` array yet
 * — those always meant "the legacy 7 fixed rows", so they fall back to
 * defaultBarcodeSettings.activeFields rather than an empty list (which would
 * silently blank every label that was printing fine before this change). */
export function normalizeBarcodeSettings(
  raw: Partial<BarcodeDesignerSettings> | null | undefined,
  /** Per-tenant currency symbol from the company profile (e.g. "AED",
   *  "SAR"). Only used to seed the `cursymbol` field's default label when
   *  the tenant has never customized it — once a tenant has explicitly set
   *  (or saved) a cursymbol label, that value always wins here, so this
   *  never silently overwrites an intentional per-field choice. */
  currencySymbol?: string,
): BarcodeDesignerSettings {
  const cursymbolSeed = currencySymbol
    ? { ...defaultBarcodeSettings.fields.cursymbol, label: currencySymbol }
    : defaultBarcodeSettings.fields.cursymbol;

  if (!raw) {
    return {
      ...defaultBarcodeSettings,
      fields: { ...defaultBarcodeSettings.fields, cursymbol: cursymbolSeed },
    };
  }

  const keys = Object.keys(
    defaultBarcodeSettings.fields,
  ) as BarcodeContentFieldKey[];

  const rawActive = Array.isArray(raw.activeFields) ? raw.activeFields : null;
  const activeFields = (rawActive ?? defaultBarcodeSettings.activeFields).filter(
    (key, index, arr) => key !== "cursymbol" && keys.includes(key) && arr.indexOf(key) === index,
  );

  return {
    ...defaultBarcodeSettings,
    ...raw,
    fields: Object.fromEntries(
      keys.map((key) => [
        key,
        key === "cursymbol"
          ? {
              ...cursymbolSeed,
              ...raw.fields?.cursymbol,
              // An empty/missing stored label means "never customized" -> tenant currency.
              label: raw.fields?.cursymbol?.label || cursymbolSeed.label,
            }
          : { ...defaultBarcodeSettings.fields[key], ...raw.fields?.[key] },
      ]),
    ) as BarcodeDesignerSettings["fields"],
    activeFields,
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

/** Returns a copy of `settings` whose currency label is the company currency.
 * Pure: the caller decides when (and whether) the result is saved, so saved
 * templates stay untouched until the user presses Save. */
export function applyCompanyCurrency(
  settings: BarcodeDesignerSettings,
  currencySymbol: string,
): BarcodeDesignerSettings {
  const symbol = currencySymbol.trim();
  if (!symbol) return settings;
  return {
    ...settings,
    fields: {
      ...settings.fields,
      cursymbol: { ...settings.fields.cursymbol, label: symbol },
    },
  };
}
