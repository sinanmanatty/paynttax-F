import { useEffect, useMemo, useState } from "react";

import { usePrintSettings } from "../../../context/PrintSettingsContext";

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
  chair: "Chair List",
  "order-type": "Order Type List",
  kitchen: "Kitchen List",
  "preparation-message": "Preparation Message List",
  kot: "KOT List",
  stock: "Stock List",
};

export default function PrintRenderer({
  printType,
  printData,
  onReady,
}: PrintRendererProps) {
  const { settings } = usePrintSettings();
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
  const resolvedTemplate = useMemo(() => {
    if (!printType) return "classic";

    const categoryPick = settings.categoryTemplates?.[category];
    if (categoryPick) return categoryPick;

    // settings.selectedTemplate/invoiceTemplate are legacy global fields
    // only ever written by the "Invoice" category's picker (see
    // chooseTemplatePage.tsx) — falling back to them for any OTHER
    // category here would resurrect the cross-category leak: whatever was
    // last picked for e.g. "Sale Return" showing up on a Sales invoice
    // print that never had its own category pick.
    if (category === "Invoice") {
      return settings.selectedTemplate ?? settings.invoiceTemplate ?? "classic";
    }

    return "classic";
  }, [
    category,
    printType,
    settings.categoryTemplates,
    settings.invoiceTemplate,
    settings.selectedTemplate,
  ]);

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
    const hasLocalTemplateSelection =
      Boolean(settings.categoryTemplates?.[category]) ||
      (category === "Invoice" && Boolean(settings.selectedTemplate));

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
    printType,
    resolvedTemplate,
    settings.categoryTemplates,
    settings.selectedTemplate,
  ]);

  useEffect(() => {
    if (!templateLoading) {
      onReady?.();
    }
  }, [onReady, templateLoading, printType, printData, backendTemplate]);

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
      const designerSettings = normalizeDesignerSettings({
        ...(activeDesignerSettings as Partial<DesignerSettings>),
        documentTitle:
          printData?.documentTitle ||
          activeDesignerSettings.documentTitle,
        titleText:
          printData?.documentTitle ||
          activeDesignerSettings.titleText,
        documentNumber:
          printData?.invoiceNo ||
          activeDesignerSettings.documentNumber,
        documentDate:
          printData?.invoiceDate ||
          activeDesignerSettings.documentDate,
        dueDate:
          printData?.dueDate ||
          printData?.invoiceDate ||
          activeDesignerSettings.dueDate,
        customerName:
          printData?.customerName ||
          activeDesignerSettings.customerName,
        customerAddress:
          printData?.customerAddress ||
          activeDesignerSettings.customerAddress,
        customerPhone:
          printData?.customerPhone ||
          activeDesignerSettings.customerPhone,
        customerEmail:
          printData?.customerEmail ||
          activeDesignerSettings.customerEmail,
        companyName:
          printData?.companyName ||
          activeDesignerSettings.companyName,
        companyAddress:
          printData?.companyAddress ||
          activeDesignerSettings.companyAddress,
        companyPhone:
          printData?.companyPhone ||
          activeDesignerSettings.companyPhone,
        taxNumber:
          printData?.trn ||
          activeDesignerSettings.taxNumber,
      });

      return <DesignerCanvas settings={designerSettings} bankDetails={printData?.bankDetails} />;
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
