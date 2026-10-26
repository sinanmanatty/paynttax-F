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
