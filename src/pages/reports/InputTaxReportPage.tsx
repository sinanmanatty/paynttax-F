import DirectionalTaxReportPage from "../../components/reports/DirectionalTaxReportPage";
import { inputTaxReportColumns } from "../../components/columns/taxReportColumns";
import { getInputTaxReport } from "../../services/reports/reportsService";

export default function InputTaxReportPage() {
  return (
    <DirectionalTaxReportPage
      breadcrumbType="input_tax_report"
      title="Input Tax Report"
      subtitle="Tax paid on purchases and purchase returns"
      subtitleSingle="Selected input tax entry"
      columns={inputTaxReportColumns}
      direction="input"
      fetchReport={getInputTaxReport}
    />
  );
}
