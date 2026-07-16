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
const invoicePrintTypes = ["invoice", "purchase", "sales_return", "purchase_return"];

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

    // Resolve per-category template, falling back to the global invoiceTemplate
    const category = PRINT_TYPE_TO_CATEGORY[printType] ?? "Invoice";
    const resolvedTemplate =
      settings.categoryTemplates?.[category] ?? settings.invoiceTemplate ?? "classic";

    if (resolvedTemplate === "modern") {
      return <ModernTemplate {...printData} />;
    }

    if (resolvedTemplate === "compact") {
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
