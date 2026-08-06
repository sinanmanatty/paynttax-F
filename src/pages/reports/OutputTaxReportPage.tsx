import DirectionalTaxReportPage from "../../components/reports/DirectionalTaxReportPage";
import { outputTaxReportColumns } from "../../components/columns/taxReportColumns";
import { getOutputTaxReport } from "../../services/reports/reportsService";

export default function OutputTaxReportPage() {
  return (
    <DirectionalTaxReportPage
      breadcrumbType="output_tax_report"
      title="Output Tax Report"
      subtitle="Tax charged on sales and sales returns"
      subtitleSingle="Selected output tax entry"
      columns={outputTaxReportColumns}
      direction="output"
      fetchReport={getOutputTaxReport}
    />
  );
}
