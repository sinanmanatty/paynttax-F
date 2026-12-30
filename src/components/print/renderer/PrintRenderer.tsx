import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";

import { usePrintSettings } from "../../../context/PrintSettingsContext";
import { useAuthStore } from "../../../store/authStore";
import { thermalPresetId } from "../templates/thermal/thermalVariants";
import {
  hasDocumentSpecificModeType,
  modeDefaultPrintTypes,
  resolveModeTemplate,
  resolveRegularTemplate,
} from "../../../utils/printTemplateResolution";
import { withDefaultPartyLabel } from "../../../utils/printPartyLabel";
import { withDefaultTotalLabel } from "../../../utils/printTotalLabel";
import { withDocumentFields } from "../../../utils/printDocumentFields";

import MasterPrintForm, {
  type MasterPrintColumn,
} from "../forms/MasterPrintForm";

import ReportPrintForm, {
  type ReportPrintData,
} from "../forms/ReportPrintForm";

import BarcodePrintForm, {
  type BarcodePrintData,
} from "../forms/BarcodePrintForm";

import ClassicTemplate from "../templates/invoice/ClassicTemplate";
import ModernTemplate from "../templates/invoice/ModernTemplate";
import CompactTemplate from "../templates/invoice/CompactTemplate";
import ThermalReceiptPreview from "../templates/thermal/ThermalReceiptPreview";
import RestaurantBillSlip from "../templates/thermal/RestaurantBillSlip";
import { usesRestaurantBillLayout } from "../../../utils/restaurantBillLayout";
import DotMatrixPrintPreview from "../templates/dotMatrix/DotMatrixPrintPreview";
import DesignerCanvas from "../templateDesigner/DesignerCanvas";
import AccountingVoucherPrintTemplate from "../templates/voucher/AccountingVoucherPrintTemplate";
import { withAmountInWords } from "../../../utils/amountInWords";
import { normalizeDesignerSettings } from "../templateDesigner/templateDesignerConfig";
import {
  getPrintTemplate,
  getPrintTemplates,
  type PrintTemplateRecord,
} from "../../../services/printSettingsService";
import type { DesignerSettings } from "../templateDesigner/designerTypes";

type PrintRendererProps = {
  printType: string | null;
  printData: any;
  onReady?: () => void;
  /** Reports whether a custom Template Designer layout is the active regular
   *  template, so the print popup can pick the page orientation. */
  onLayoutKind?: (kind: "standard" | "designer") => void;
  /** Dot-matrix mode: the saved template's page settings (paper size), or
   *  null when no custom dot-matrix template is active. */
  onDotMatrixPage?: (
    page: { paperWidth?: unknown; paperHeight?: unknown } | null,
  ) => void;
  /** Non-null when the saved template could not be used and the built-in
   *  fallback was printed instead. */
  onTemplateIssue?: (issue: string | null) => void;
};

const TEMPLATE_UNAVAILABLE_NOTICE =
  "The selected print template is unavailable. A built-in template was used instead.";

const masterPrintTypes = [
  "bank",
  "customer",
  "supplier",
  "employee",
  "user",
  "branch",
  "unit",
  "barcode_series",
  "category",
  "ledger",
  "tax_model",
  "tax",
  "vehicle",
  "stockLocation",
  "counter",
  "department",
  "account_group",

  // KOT master pages
  "floor",
  "section",
  "table",
  "chair",
  "order-type",
  "charge-type",
  "kitchen",
  "preparation-message",
  "kot",

  // Stock — list-style data ({ title, columns, rows })
  "stock",
];

// Transaction document types that share the invoice template pipeline.
const invoicePrintTypes = [
  "invoice",
  "purchase",
  "sales_return",
  "purchase_return",
  "quotation",
  "sales_order",
  "purchase_order",
  "delivery_note",
  "proforma_invoice",
  "service_invoice",
  "voucher",
];

// Maps each print type to the category name used in ChooseTemplatePage.
const PRINT_TYPE_TO_CATEGORY: Record<string, string> = {
  invoice:          "Invoice",
  purchase:         "Purchase",
  sales_return:     "Sale Return",
  purchase_return:  "Purchase Return",
  quotation:        "Quotation",
  sales_order:      "Sale Order",
  purchase_order:   "Purchase Order",
  delivery_note:    "Delivery Note",
  proforma_invoice: "Proforma Invoice",
  service_invoice:  "Service",
  voucher:          "Voucher",
};

const PRINT_TYPE_TO_API_TYPE: Record<string, string> = {
  invoice: "sales_invoice",
  purchase: "purchase_invoice",
  sales_return: "sales_return",
  purchase_return: "purchase_return",
  quotation: "quotation",
  sales_order: "sales_order",
  purchase_order: "purchase_order",
  delivery_note: "delivery_note",
  proforma_invoice: "proforma_invoice",
  service_invoice: "service_invoice",
  voucher: "voucher",
};

const defaultColumns: MasterPrintColumn[] = [
  {
    key: "name",
    label: "Name",
  },
];

const defaultTitles: Record<string, string> = {
  bank: "Bank List",
  customer: "Customer List",
  supplier: "Supplier List",
  employee: "Employee List",
  user: "User List",
  branch: "Branch List",
  unit: "Unit List",
  barcode_series: "Barcode Series List",
  category: "Category List",
  ledger: "Ledger List",
  tax_model: "Tax Model List",
  tax: "Tax List",
  vehicle: "Vehicle List",
  stockLocation: "Stock Location List",
  counter: "Country List",
  department: "Department List",
  account_group: "Account Group List",

  floor: "Floor List",
  section: "Section List",
  table: "Table List",
  "order-type": "Order Type List",
  "charge-type": "Charge Type List",
  kitchen: "Kitchen List",
  "preparation-message": "Preparation Message List",
  kot: "KOT List",
  stock: "Stock List",
};

function PrintRendererInner({
  printType,
  printData: rawPrintData,
  onReady,
  onLayoutKind,
  onDotMatrixPage,
  onTemplateIssue,
}: PrintRendererProps) {
  const { settings } = usePrintSettings();
  // Purchase-side documents carry the supplier in the customer slot; default
  // the party label so every purchase print path says SUPPLIER.
  const printData = useMemo(
    () =>
      withAmountInWords(
        withDocumentFields(
          printType,
          withDefaultTotalLabel(printType, withDefaultPartyLabel(printType, rawPrintData)),
        ),
      ),
    [printType, rawPrintData],
  );
  // A4 documents issued from a branch print the company's registered office as a footer line
  // (createBasePrintSnapshot sets it only when the header shows a different branch address).
  const registeredOffice =
    typeof (printData as { registeredOffice?: unknown } | null)?.registeredOffice === "string"
      ? ((printData as { registeredOffice: string }).registeredOffice).trim()
      : "";
  const withRegisteredOffice = (node: ReactNode) =>
    registeredOffice ? (
      <>
        {node}
        <p
          data-testid="registered-office"
          className="mx-auto mt-2 w-full break-inside-avoid text-center text-[10px] text-gray-600"
        >
          Registered Office: {registeredOffice}
        </p>
      </>
    ) : (
      node
    );
  const selectedPrintMode =
    typeof printData === "object" &&
    printData !== null &&
    "_printMode" in printData
      ? (printData as { _printMode?: typeof settings.printMode })._printMode
      : undefined;
  const effectivePrintMode = selectedPrintMode || settings.printMode;
  const [backendTemplate, setBackendTemplate] =
    useState<PrintTemplateRecord | null>(null);
  const [templateLoading, setTemplateLoading] = useState(true);
  const [templateIssue, setTemplateIssue] = useState<string | null>(null);

  const category = printType ? PRINT_TYPE_TO_CATEGORY[printType] ?? "Invoice" : "Invoice";
  const { template: resolvedTemplate, hasLocalSelection } = useMemo(
    () =>
      printType
        ? resolveRegularTemplate(settings, category)
        : { template: "classic", hasLocalSelection: false },
    [
      category,
      printType,
      settings.categoryTemplates,
      settings.invoiceTemplate,
      settings.selectedTemplate,
    ],
  );

  // Loads the custom template (if any) this print should use.
  //
  // Priority, regular (A4):
  //   1. category pick (legacy Invoice selectedTemplate interpreted)
  //   2. backend is_default for this document type + regular
  //   3. built-in template
  // Priority, thermal / dot-matrix:
  //   1. backend is_default for THIS document's own print_type + mode, when
  //      that type is document-specific (not the shared "receipt" /
  //      dot-matrix "sales_invoice" type the choosers save under)
  //   2. shared mode pick: modeTemplates slot (legacy selectedTemplate
  //      interpreted) - one template reused across documents
  //   3. backend is_default for the document type / shared mode type
  //   4. built-in template
  // A saved custom pick that is missing, deleted, from another tenant, of
  // the wrong mode or unloadable NEVER falls through to unrelated designer
  // settings or another mode's template: it renders the built-in template
  // and reports a non-blocking notice. The stored selection is not edited.
  useEffect(() => {
    if (!printType || !invoicePrintTypes.includes(printType)) {
      setBackendTemplate(null);
      setTemplateLoading(false);
      setTemplateIssue(null);
      return;
    }

    let mounted = true;
    const apiPrintType = PRINT_TYPE_TO_API_TYPE[printType] ?? "sales_invoice";

    const finish = (
      template: PrintTemplateRecord | null,
      issue: string | null,
    ) => {
      if (!mounted) return;
      setBackendTemplate(template);
      setTemplateIssue(issue);
      setTemplateLoading(false);
    };

    // Loads a saved custom template by id and checks it can serve this mode.
    const loadSelected = (
      id: number,
      mode: "regular" | "thermal" | "dot_matrix",
    ) => {
      setTemplateLoading(true);
      getPrintTemplate(id)
        .then((response) => {
          const template = response.data.data;
          if (
            !template ||
            template.print_mode !== mode ||
            template.is_active === false
          ) {
            finish(null, TEMPLATE_UNAVAILABLE_NOTICE);
            return;
          }
          finish(template, null);
        })
        .catch(() => finish(null, TEMPLATE_UNAVAILABLE_NOTICE));
    };

    const loadDefault = (
      mode: "regular" | "thermal" | "dot_matrix",
      types: string[],
    ) => {
      setTemplateLoading(true);
      const tryType = (index: number): Promise<PrintTemplateRecord | null> => {
        if (index >= types.length) return Promise.resolve(null);
        return getPrintTemplates({ print_type: types[index], print_mode: mode })
          .then(
            (response) =>
              response.data.data.find(
                (template) =>
                  template.is_default &&
                  template.is_active !== false &&
                  template.print_mode === mode,
              ) ?? null,
          )
          .then((found) => found ?? tryType(index + 1));
      };
      tryType(0)
        // A missing default (or unreadable list) is not an error: the
        // built-in template is the intended fallback and nothing was
        // explicitly selected, so no notice.
        .then((template) => finish(template, null))
        .catch(() => finish(null, null));
    };

    if (
      (effectivePrintMode === "thermal" || effectivePrintMode === "dot_matrix") &&
      apiPrintType === "service_invoice"
    ) {
      // Service Invoice thermal uses only a template saved for
      // service_invoice itself. The shared receipt pick / "receipt" default
      // is a sales-receipt design with no discount, scope, salesman or due
      // date fields, so its totals would not reconcile here: without a
      // Service-specific default the built-in layout prints instead. The
      // shared template is neither read for this print nor modified. The
      // same applies to dot matrix: the shared sales stationery layout is not
      // borrowed; without a Service default the fixed-width text invoice
      // prints (DotMatrixPrintPreview).
      const serviceMode = effectivePrintMode;
      setTemplateLoading(true);
      getPrintTemplates({ print_type: apiPrintType, print_mode: serviceMode })
        .then(
          (response) =>
            response.data.data.find(
              (template) =>
                template.is_default &&
                template.is_active !== false &&
                template.print_mode === serviceMode &&
                template.print_type === apiPrintType,
            ) ?? null,
        )
        .catch(() => null)
        .then((template) => finish(template, null));
      return () => {
        mounted = false;
      };
    }

    if (effectivePrintMode === "thermal" || effectivePrintMode === "dot_matrix") {
      const mode = effectivePrintMode;
      const picked = resolveModeTemplate(settings, mode);

      const applySharedPick = () => {
        if (picked.kind === "custom") {
          loadSelected(picked.id, mode);
        } else if (picked.kind === "builtin") {
          finish(null, null);
        } else if (picked.kind === "invalid") {
          finish(null, TEMPLATE_UNAVAILABLE_NOTICE);
        } else {
          loadDefault(mode, modeDefaultPrintTypes(apiPrintType, mode));
        }
      };

      if (picked.kind === "none" || !hasDocumentSpecificModeType(apiPrintType, mode)) {
        applySharedPick();
      } else {
        // A shared pick exists: a default assigned to this document's own
        // type still wins. Only the document's own type is consulted -
        // another document's default is never borrowed.
        setTemplateLoading(true);
        getPrintTemplates({ print_type: apiPrintType, print_mode: mode })
          .then(
            (response) =>
              response.data.data.find(
                (template) =>
                  template.is_default &&
                  template.is_active !== false &&
                  template.print_mode === mode &&
                  template.print_type === apiPrintType,
              ) ?? null,
          )
          .catch(() => null)
          .then((documentDefault) => {
            if (!mounted) return;
            if (documentDefault) finish(documentDefault, null);
            else applySharedPick();
          });
      }

      return () => {
        mounted = false;
      };
    }

    const customTemplateId =
      typeof resolvedTemplate === "string" &&
      /^custom:\d+$/.test(resolvedTemplate)
        ? Number(resolvedTemplate.replace("custom:", ""))
        : null;

    if (customTemplateId) {
      loadSelected(customTemplateId, "regular");
    } else if (hasLocalSelection) {
      // Built-in template picked explicitly: no backend lookup.
      finish(null, null);
    } else {
      loadDefault("regular", [apiPrintType]);
    }

    return () => {
      mounted = false;
    };
  }, [
    category,
    effectivePrintMode,
    hasLocalSelection,
    printType,
    resolvedTemplate,
    settings.categoryTemplates,
    settings.selectedTemplate,
    settings.modeTemplates,
  ]);

  useEffect(() => {
    onTemplateIssue?.(templateIssue);
  }, [onTemplateIssue, templateIssue]);

  // Mirrors the DesignerCanvas branch further down: a custom designer layout
  // is rendered only for regular-mode invoice-pipeline documents.
  const designerKey = backendTemplate
    ? `custom:${backendTemplate.id}`
    : resolvedTemplate;
  const usesDesignerLayout =
    effectivePrintMode === "regular" &&
    !!printType &&
    invoicePrintTypes.includes(printType) &&
    typeof designerKey === "string" &&
    designerKey.startsWith("custom:") &&
    !designerKey.startsWith("custom:thermal:") &&
    Boolean(backendTemplate?.settings);

  useEffect(() => {
    if (!templateLoading) {
      onLayoutKind?.(usesDesignerLayout ? "designer" : "standard");
      onDotMatrixPage?.(
        effectivePrintMode === "dot_matrix"
          ? ((backendTemplate?.settings as { pageSettings?: { paperWidth?: unknown; paperHeight?: unknown } } | undefined)
              ?.pageSettings ?? null)
          : null,
      );
      onReady?.();
    }
  }, [onReady, onLayoutKind, onDotMatrixPage, effectivePrintMode, usesDesignerLayout, templateLoading, printType, printData, backendTemplate]);

  if (!printType) return null;

  if (masterPrintTypes.includes(printType)) {
    const data = printData as {
      title?: string;
      columns?: MasterPrintColumn[];
      rows?: any[];
    };

    return (
      <MasterPrintForm
        title={data?.title || defaultTitles[printType] || "Master List"}
        columns={
          data?.columns && data.columns.length > 0
            ? data.columns
            : defaultColumns
        }
        rows={data?.rows || []}
      />
    );
  }

  if (printType === "report") {
    return <ReportPrintForm data={printData as ReportPrintData} />;
  }

  if (printType === "barcode") {
    return (
      <BarcodePrintForm
        data={printData as BarcodePrintData}
        settings={settings.barcodeSettings}
      />
    );
  }

  if (invoicePrintTypes.includes(printType)) {
    if (effectivePrintMode === "thermal" && usesRestaurantBillLayout(settings, printData as { orderTypeLabel?: string })) {
      return <RestaurantBillSlip printData={printData as never} settings={settings} />;
    }

    if (effectivePrintMode === "thermal") {
      return (
        <ThermalReceiptPreview
          printData={printData}
          builtInTemplate={(() => {
            // Built-in pick (thermal_template_1..6) selects the layout; a custom
            // template (customTemplate below) still takes precedence.
            const picked = resolveModeTemplate(settings, "thermal");
            return thermalPresetId(picked, settings.thermalTemplate, useAuthStore.getState().businessCategory);
          })()}
          customTemplate={
            backendTemplate?.settings as
              | Parameters<typeof ThermalReceiptPreview>[0]["customTemplate"]
              | undefined
          }
        />
      );
    }

    if (effectivePrintMode === "dot_matrix") {
      return (
        <DotMatrixPrintPreview
          printData={printData}
          customTemplate={backendTemplate?.settings}
        />
      );
    }

    const backendCustomTemplateKey = backendTemplate
      ? (`custom:${backendTemplate.id}` as const)
      : null;
    // A saved custom pick that could not be loaded renders the built-in
    // classic template; the global designerSettings belong to whichever
    // template was last designed and must not stand in for it.
    const activeTemplate =
      backendCustomTemplateKey ??
      (typeof resolvedTemplate === "string" &&
      resolvedTemplate.startsWith("custom:")
        ? "classic"
        : resolvedTemplate);
    const activeDesignerSettings = backendTemplate?.settings;

    if (
      typeof activeTemplate === "string" &&
      activeTemplate.startsWith("custom:") &&
      activeDesignerSettings
    ) {
      // PrintRenderer only ever reaches this branch for a REAL print
      // (printData is the actual document being printed — template
      // *preview* renders DesignerCanvas separately, from
      // chooseTemplatePage.tsx, with no printData at all). So every
      // per-document field below must reflect the real record, even when
      // that real value is empty/blank — falling back to
      // activeDesignerSettings.<field> (the custom template's own saved
      // design-time sample, e.g. "123 Business Street..." /
      // "contact@samplecustomer.com") would silently print sample fixture
      // data on a real document, which is exactly the bug this whole
      // runtime-binding pipeline exists to prevent. Confirmed live: a real
      // Sales Return report print (customerAddress/customerEmail genuinely
      // unavailable from that source) rendered the template's sample
      // address and sample email instead of blank fields.
      //
      // documentTitle/titleText are the one exception left as `||`: they
      // represent a layout/label choice more than per-document data, and
      // printData.documentTitle is usually intentionally omitted (falls
      // back to the template's own configured heading, e.g. "Sales
      // Return") rather than "unavailable real data".
      const designerSettings = normalizeDesignerSettings({
        ...(activeDesignerSettings as Partial<DesignerSettings>),
        documentTitle:
          printData?.documentTitle ||
          activeDesignerSettings.documentTitle,
        titleText:
          printData?.documentTitle ||
          activeDesignerSettings.titleText,
        documentNumber: printData?.invoiceNo ?? "",
        documentDate: printData?.invoiceDate ?? "",
        dueDate: printData?.dueDate || printData?.invoiceDate || "",
        customerName: printData?.customerName ?? "",
        customerAddress: printData?.customerAddress ?? "",
        customerPhone: printData?.customerPhone ?? "",
        customerEmail: printData?.customerEmail ?? "",
        companyName: printData?.companyName ?? "",
        companyAddress: printData?.companyAddress ?? "",
        companyPhone: printData?.companyPhone ?? "",
        taxNumber: printData?.trn ?? "",
      });

      return withRegisteredOffice(
        <DesignerCanvas
          settings={designerSettings}
          bankDetails={printData?.bankDetails}
          printData={printData}
        />,
      );
    }

    const isVoucher =
      printType === "voucher" ||
      Boolean(printData?.isVoucher);

    if (isVoucher && effectivePrintMode === "regular") {
      return <AccountingVoucherPrintTemplate {...printData} />;
    }

    if (activeTemplate === "classic_bank_details") {
      return withRegisteredOffice(<ClassicTemplate {...printData} />);
    }

    if (activeTemplate === "modern_bank_details") {
      return withRegisteredOffice(<ModernTemplate {...printData} />);
    }

    if (activeTemplate === "compact_bank_details") {
      return withRegisteredOffice(<CompactTemplate {...printData} />);
    }

    if (activeTemplate === "modern") {
      return withRegisteredOffice(<ModernTemplate {...printData} />);
    }

    if (activeTemplate === "compact") {
      return withRegisteredOffice(<CompactTemplate {...printData} />);
    }

    return withRegisteredOffice(<ClassicTemplate {...printData} />);
  }

  return (
    <div className="p-6 text-sm text-black">
      No print form found for: {printType}
    </div>
  );
}

const isCancelledOrReversed = (
  value: unknown,
): "CANCELLED" | "REVERSED" | null => {
  if (typeof value !== "string") return null;
  const v = value.trim().toUpperCase();
  if (v === "REVERSED") return "REVERSED";
  if (v === "CANCELLED") return "CANCELLED";
  return null;
};

// A reprinted cancelled or reversed document must never look like a live one. Done here
// (not inside each template) so it applies to every regular template,
// thermal, dot matrix and custom designer output.
export default function PrintRenderer(props: PrintRendererProps) {
  const { onTemplateIssue } = props;
  const [templateIssue, setTemplateIssue] = useState<string | null>(null);
  const handleTemplateIssue = useCallback(
    (issue: string | null) => {
      setTemplateIssue(issue);
      onTemplateIssue?.(issue);
    },
    [onTemplateIssue],
  );
  const isDoc =
    Boolean(props.printType) &&
    invoicePrintTypes.includes(props.printType as string);

  const bannerText = isDoc
    ? isCancelledOrReversed(props.printData?.documentStatus)
    : null;

  return (
    <>
      {bannerText && (
        <div
          data-testid="cancelled-banner"
          className="mx-auto my-2 w-full border-2 border-red-600 py-1 text-center text-[14px] font-extrabold tracking-widest text-red-600"
        >
          {bannerText}
        </div>
      )}
      {templateIssue && (
        // Screen-only: never part of the printed page.
        <div
          role="status"
          data-testid="template-fallback-notice"
          className="print:hidden mx-auto my-2 w-full rounded border border-amber-400 bg-amber-50 px-3 py-1 text-center text-[12px] text-amber-800"
        >
          {templateIssue}
        </div>
      )}
      <PrintRendererInner {...props} onTemplateIssue={handleTemplateIssue} />
    </>
  );
}
