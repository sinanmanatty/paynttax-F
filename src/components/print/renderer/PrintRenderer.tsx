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
];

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
        title={data.title || "Master List"}
        columns={data.columns || []}
        rows={data.rows || []}
      />
    );
  }

  if (printType === "report") {
    return <ReportPrintForm data={printData as ReportPrintData} />;
  }

  if (printType === "invoice") {
    if (settings.printMode === "thermal") {
      return <ThermalReceiptPreview />;
    }

    if (settings.invoiceTemplate === "modern") {
      return <ModernTemplate {...printData} />;
    }

    if (settings.invoiceTemplate === "compact") {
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