import { useEffect, useMemo, useState } from "react";

import { usePrintSettings } from "../../../context/PrintSettingsContext";
import { resolveRegularTemplate } from "../../../utils/printTemplateResolution";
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
import DotMatrixPrintPreview from "../templates/dotMatrix/DotMatrixPrintPreview";
import DesignerCanvas from "../templateDesigner/DesignerCanvas";
import AccountingVoucherPrintTemplate from "../templates/voucher/AccountingVoucherPrintTemplate";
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
};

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
}: PrintRendererProps) {
  const { settings } = usePrintSettings();
  // Purchase-side documents carry the supplier in the customer slot; default
  // the party label so every purchase print path says SUPPLIER.
  const printData = useMemo(
    () =>
      withDocumentFields(
        printType,
        withDefaultTotalLabel(printType, withDefaultPartyLabel(printType, rawPrintData)),
      ),
    [printType, rawPrintData],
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

  useEffect(() => {
    if (!printType || !invoicePrintTypes.includes(printType)) {
      setBackendTemplate(null);
      setTemplateLoading(false);
      return;
    }

    let mounted = true;
    const selectedTemplate =
      typeof settings.selectedTemplate === "string"
        ? settings.selectedTemplate
        : "";

    if (effectivePrintMode === "thermal") {
      const customThermalTemplateId = selectedTemplate.startsWith(
        "custom:thermal:",
      )
        ? Number(selectedTemplate.replace("custom:thermal:", ""))
        : null;

      if (!customThermalTemplateId) {
        setBackendTemplate(null);
        setTemplateLoading(false);
        return;
      }

      setTemplateLoading(true);
      getPrintTemplate(customThermalTemplateId)
        .then((response) => {
          if (mounted) setBackendTemplate(response.data.data);
        })
        .catch(() => {
          if (mounted) setBackendTemplate(null);
        })
        .finally(() => {
          if (mounted) setTemplateLoading(false);
        });

      return () => {
        mounted = false;
      };
    }

    if (effectivePrintMode === "dot_matrix") {
      const customDotMatrixTemplateId = selectedTemplate.startsWith(
        "custom:dot_matrix:",
      )
        ? Number(selectedTemplate.replace("custom:dot_matrix:", ""))
        : null;

      if (!customDotMatrixTemplateId) {
        setBackendTemplate(null);
        setTemplateLoading(false);
        return;
      }

      setTemplateLoading(true);
      getPrintTemplate(customDotMatrixTemplateId)
        .then((response) => {
          if (mounted) setBackendTemplate(response.data.data);
        })
        .catch(() => {
          if (mounted) setBackendTemplate(null);
        })
        .finally(() => {
          if (mounted) setTemplateLoading(false);
        });

      return () => {
        mounted = false;
      };
    }

    const customTemplateId =
      typeof resolvedTemplate === "string" &&
      resolvedTemplate.startsWith("custom:") &&
      !resolvedTemplate.startsWith("custom:thermal:")
        ? Number(resolvedTemplate.replace("custom:", ""))
        : null;
    // Same category-scoping as resolvedTemplate above: settings.selectedTemplate
    // only legitimately applies when category === "Invoice" (the one thing
    // still writing it). Checking it unconditionally here would make every
    // OTHER category skip its own is_default backend lookup whenever ANY
    // Invoice template had ever been picked.
    const hasLocalTemplateSelection = hasLocalSelection;

    if (!customTemplateId && hasLocalTemplateSelection) {
      setBackendTemplate(null);
      setTemplateLoading(false);
      return;
    }

    const loadTemplate = customTemplateId
      ? getPrintTemplate(customTemplateId).then((response) => response.data.data)
      : getPrintTemplates({
          print_type: PRINT_TYPE_TO_API_TYPE[printType] ?? "sales_invoice",
          print_mode: "regular",
        }).then(
          (response) =>
            response.data.data.find((template) => template.is_default) ?? null,
        );

    setTemplateLoading(true);
    loadTemplate
      .then((template) => {
        if (mounted) setBackendTemplate(template);
      })
      .catch(() => {
        if (mounted) setBackendTemplate(null);
      })
      .finally(() => {
        if (mounted) setTemplateLoading(false);
      });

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
  ]);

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
    Boolean(backendTemplate?.settings ?? settings.designerSettings);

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
    if (effectivePrintMode === "thermal") {
      return (
        <ThermalReceiptPreview
          printData={printData}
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
    const activeTemplate = backendCustomTemplateKey ?? resolvedTemplate;
    const activeDesignerSettings =
      backendTemplate?.settings ??
      settings.designerSettings;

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

      return (
        <DesignerCanvas
          settings={designerSettings}
          bankDetails={printData?.bankDetails}
          printData={printData}
        />
      );
    }

    const isVoucher =
      printType === "voucher" ||
      Boolean(printData?.isVoucher);

    if (isVoucher && effectivePrintMode === "regular") {
      return <AccountingVoucherPrintTemplate {...printData} />;
    }

    if (activeTemplate === "classic_bank_details") {
      return <ClassicTemplate {...printData} />;
    }

    if (activeTemplate === "modern_bank_details") {
      return <ModernTemplate {...printData} />;
    }

    if (activeTemplate === "compact_bank_details") {
      return <CompactTemplate {...printData} />;
    }

    if (activeTemplate === "modern") {
      return <ModernTemplate {...printData} />;
    }

    if (activeTemplate === "compact") {
      return <CompactTemplate {...printData} />;
    }

    return <ClassicTemplate {...printData} />;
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
      <PrintRendererInner {...props} />
    </>
  );
}
