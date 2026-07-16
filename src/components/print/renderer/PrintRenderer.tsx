import { useEffect, useMemo, useState } from "react";

import { usePrintSettings } from "../../../context/PrintSettingsContext";

import MasterPrintForm, {
  type MasterPrintColumn,
} from "../forms/MasterPrintForm";

import ReportPrintForm, {
  type ReportPrintData,
} from "../forms/ReportPrintForm";

import ClassicTemplate from "../templates/invoice/ClassicTemplate";
import ModernTemplate from "../templates/invoice/ModernTemplate";
import CompactTemplate from "../templates/invoice/CompactTemplate";
import ThermalReceiptPreview from "../templates/thermal/ThermalReceiptPreview";
import DesignerCanvas from "../templateDesigner/DesignerCanvas";
import {
  normalizeDesignerSettings,
} from "../templateDesigner/templateDesignerConfig";
import {
  getPrintTemplate,
  getPrintTemplates,
  type PrintTemplateRecord,
} from "../../../services/printSettingsService";
import type { DesignerSettings } from "../templateDesigner/designerTypes";

type PrintRendererProps = {
  printType: string | null;
  printData: any;
};

const masterPrintTypes = [
  "bank",
  "customer",
  "supplier",
  "employee",
  "user",
  "branch",
  "unit",
  "category",
  "ledger",
  "vehicle",
  "warehouse",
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
  category: "Category List",
  ledger: "Ledger List",
  vehicle: "Vehicle List",
  warehouse: "Warehouse List",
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
}: PrintRendererProps) {
  const { settings } = usePrintSettings();
  const [backendTemplate, setBackendTemplate] =
    useState<PrintTemplateRecord | null>(null);

  const category = printType ? PRINT_TYPE_TO_CATEGORY[printType] ?? "Invoice" : "Invoice";
  const resolvedTemplate = useMemo(
    () =>
      printType
        ? settings.categoryTemplates?.[category] ??
          settings.selectedTemplate ??
          settings.invoiceTemplate ??
          "classic"
        : "classic",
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
      return;
    }

    if (settings.printMode === "thermal") {
      setBackendTemplate(null);
      return;
    }

    let mounted = true;
    const customTemplateId =
      typeof resolvedTemplate === "string" &&
      resolvedTemplate.startsWith("custom:")
        ? Number(resolvedTemplate.replace("custom:", ""))
        : null;
    const hasLocalTemplateSelection =
      Boolean(settings.categoryTemplates?.[category]) ||
      Boolean(settings.selectedTemplate);

    if (!customTemplateId && hasLocalTemplateSelection) {
      setBackendTemplate(null);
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

    loadTemplate
      .then((template) => {
        if (mounted) setBackendTemplate(template);
      })
      .catch(() => {
        if (mounted) setBackendTemplate(null);
      });

    return () => {
      mounted = false;
    };
  }, [
    category,
    printType,
    resolvedTemplate,
    settings.categoryTemplates,
    settings.printMode,
    settings.selectedTemplate,
  ]);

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

  if (invoicePrintTypes.includes(printType)) {
    if (settings.printMode === "thermal") {
      return <ThermalReceiptPreview />;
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

      return <DesignerCanvas settings={designerSettings} />;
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
