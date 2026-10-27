// Single source of truth for "which REGULAR (A4) template will a document
// category actually print with". PrintRenderer, the Settings > Print
// "Current Template" card and the Template Gallery's "Selected" badge all
// read this so they cannot drift apart again.
import type {
  InvoiceTemplate,
  SelectedPrintTemplate,
} from "../context/PrintSettingsContext";

export const BUILT_IN_TEMPLATE_NAMES: Record<InvoiceTemplate, string> = {
  classic: "Template 1",
  modern: "Template 2",
  compact: "Template 3",
  thermal: "Template 4",
  classic_bank_details: "Template 5",
  modern_bank_details: "Template 6",
  compact_bank_details: "Template 7",
};

const BUILT_IN_STYLE_NAMES: Record<InvoiceTemplate, string> = {
  classic: "Classic",
  modern: "Modern",
  compact: "Compact",
  thermal: "Thermal",
  classic_bank_details: "Classic with bank details",
  modern_bank_details: "Modern with bank details",
  compact_bank_details: "Compact with bank details",
};

export function isBuiltInTemplateKey(value: unknown): value is InvoiceTemplate {
  return (
    typeof value === "string" &&
    Object.prototype.hasOwnProperty.call(BUILT_IN_TEMPLATE_NAMES, value)
  );
}

/** A key the REGULAR renderer can use: built-in invoice template or a
 *  regular custom template. Thermal / dot-matrix keys are not valid here. */
export function isRegularTemplateKey(value: unknown): boolean {
  return (
    isBuiltInTemplateKey(value) ||
    (typeof value === "string" && /^custom:\d+$/.test(value))
  );
}

type ResolveInput = {
  categoryTemplates?: Record<string, SelectedPrintTemplate | null>;
  selectedTemplate?: SelectedPrintTemplate;
  invoiceTemplate?: SelectedPrintTemplate | string | null;
};

export type ResolvedRegularTemplate = {
  template: string;
  /** True when the tenant explicitly picked this (category or legacy
   *  global pick). False means it is the built-in fallback and a backend
   *  is_default custom template may still take over at print time. */
  hasLocalSelection: boolean;
};

export function resolveRegularTemplate(
  input: ResolveInput,
  category: string,
): ResolvedRegularTemplate {
  const categoryPick = input.categoryTemplates?.[category];
  if (categoryPick) return { template: categoryPick, hasLocalSelection: true };

  // selectedTemplate / invoiceTemplate are legacy global fields only ever
  // written by the "Invoice" category picker; other categories must not
  // inherit them. A thermal/dot-matrix selection stored in the shared
  // selectedTemplate column is not a regular template, so it is ignored.
  if (category === "Invoice") {
    if (isRegularTemplateKey(input.selectedTemplate)) {
      return {
        template: input.selectedTemplate as string,
        hasLocalSelection: true,
      };
    }
    if (isRegularTemplateKey(input.invoiceTemplate)) {
      return {
        template: input.invoiceTemplate as string,
        hasLocalSelection: false,
      };
    }
  }

  return { template: "classic", hasLocalSelection: false };
}

// ---------------------------------------------------------------------------
// Thermal / dot-matrix selections.
//
// These used to share the single `selectedTemplate` slot with the regular
// (A4) Invoice pick, so choosing one overwrote another. Each non-regular mode
// now has its own slot in `modeTemplates`. A legacy value still sitting in
// `selectedTemplate` is interpreted (never rewritten) as that mode's pick.
// ---------------------------------------------------------------------------
export type ModeTemplateMode = "thermal" | "dot_matrix";

export type ModeTemplates = Partial<
  Record<ModeTemplateMode, SelectedPrintTemplate | string | null>
>;

const MODE_CUSTOM_PREFIX: Record<ModeTemplateMode, string> = {
  thermal: "custom:thermal:",
  dot_matrix: "custom:dot_matrix:",
};

const MODE_BUILT_IN_PATTERN: Record<ModeTemplateMode, RegExp> = {
  thermal: /^thermal_template_\d+$/,
  dot_matrix: /^dot_matrix_\d+$/,
};

export type ModeTemplateResolution =
  /** Tenant picked a saved custom template for this mode. */
  | { kind: "custom"; id: number; key: string; source: "mode" | "legacy" }
  /** Tenant picked a built-in template for this mode. */
  | { kind: "builtin"; key: string }
  /** A stored value exists but cannot belong to this mode. */
  | { kind: "invalid"; key: string }
  /** No pick for this mode: a backend is_default may still apply. */
  | { kind: "none" };

function classifyModeKey(
  value: unknown,
  mode: ModeTemplateMode,
): "custom" | "builtin" | "other" | "empty" {
  if (typeof value !== "string" || value === "") return "empty";
  const prefix = MODE_CUSTOM_PREFIX[mode];
  if (value.startsWith(prefix)) {
    const id = Number(value.slice(prefix.length));
    return Number.isInteger(id) && id > 0 ? "custom" : "other";
  }
  if (MODE_BUILT_IN_PATTERN[mode].test(value)) return "builtin";
  return "other";
}

function asModeTemplates(value: unknown): ModeTemplates {
  return typeof value === "object" && value !== null
    ? (value as ModeTemplates)
    : {};
}

/** Which template did the tenant pick for a thermal / dot-matrix print?
 *  Order: own slot in modeTemplates, then a legacy value in the shared
 *  selectedTemplate. A key that belongs to another mode is never reused. */
export function resolveModeTemplate(
  input: { modeTemplates?: unknown; selectedTemplate?: unknown },
  mode: ModeTemplateMode,
): ModeTemplateResolution {
  const own = asModeTemplates(input.modeTemplates)[mode];
  const ownKind = classifyModeKey(own, mode);
  if (ownKind === "custom") {
    const key = own as string;
    return {
      kind: "custom",
      id: Number(key.slice(MODE_CUSTOM_PREFIX[mode].length)),
      key,
      source: "mode",
    };
  }
  if (ownKind === "builtin") return { kind: "builtin", key: own as string };
  if (ownKind === "other") return { kind: "invalid", key: String(own) };

  const legacy = input.selectedTemplate;
  const legacyKind = classifyModeKey(legacy, mode);
  if (legacyKind === "custom") {
    const key = legacy as string;
    return {
      kind: "custom",
      id: Number(key.slice(MODE_CUSTOM_PREFIX[mode].length)),
      key,
      source: "legacy",
    };
  }
  if (legacyKind === "builtin") return { kind: "builtin", key: legacy as string };
  // "other" here is normal: the shared slot may hold a regular key.
  return { kind: "none" };
}

/** Copies a legacy mode pick out of the shared selectedTemplate into its own
 *  modeTemplates slot (in memory), so a later regular pick that overwrites
 *  selectedTemplate cannot erase it. Existing slots are never replaced. */
export function deriveModeTemplates(
  modeTemplates: unknown,
  selectedTemplate: unknown,
): ModeTemplates {
  const next: ModeTemplates = { ...asModeTemplates(modeTemplates) };
  for (const mode of ["thermal", "dot_matrix"] as const) {
    if (classifyModeKey(next[mode], mode) !== "empty") continue;
    const kind = classifyModeKey(selectedTemplate, mode);
    if (kind === "custom" || kind === "builtin") {
      next[mode] = selectedTemplate as string;
    }
  }
  return next;
}

/** The print_type every thermal / dot-matrix chooser and designer saves
 *  templates under. A template of this type is a SHARED mode template (the
 *  UI applies it to every document), not a document-specific one. */
export const MODE_SHARED_PRINT_TYPE: Record<ModeTemplateMode, string> = {
  thermal: "receipt",
  dot_matrix: "sales_invoice",
};

/** True when a backend is_default for this print_type can only have been
 *  meant for this one document type in this mode, so it outranks the shared
 *  mode pick. The shared type itself (thermal "receipt", dot-matrix
 *  "sales_invoice") is ambiguous and is NOT treated as document-specific. */
export function hasDocumentSpecificModeType(
  apiPrintType: string,
  mode: ModeTemplateMode,
): boolean {
  return apiPrintType !== MODE_SHARED_PRINT_TYPE[mode];
}

/** Backend print_type values whose is_default may apply to a document in a
 *  thermal / dot-matrix print, most specific first. Only the document's own
 *  type (plus the thermal receipt type, which is thermal-wide by design). */
export function modeDefaultPrintTypes(
  apiPrintType: string,
  mode: ModeTemplateMode,
): string[] {
  const types = [apiPrintType];
  if (mode === "thermal" && apiPrintType !== "receipt") types.push("receipt");
  return types;
}

/** Human label for the Settings card, e.g. "Template 3 (Compact)". */
export function describeTemplate(
  template: string,
  customName?: string | null,
): string {
  if (isBuiltInTemplateKey(template)) {
    return `${BUILT_IN_TEMPLATE_NAMES[template]} (${BUILT_IN_STYLE_NAMES[template]})`;
  }
  if (template.startsWith("custom:")) {
    return customName ? `Custom: ${customName}` : "Custom template";
  }
  return template;
}
