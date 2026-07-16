import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import userActivityColumns from "../../components/columns/userActivityColumns";
import { userActivityData } from "../../data/Reports/userActivityData";

const config: ReportPageConfig = {
  breadcrumbType: "user_activity_report",
  title: "User Activity Report",
  subtitle: "User login and activity history",
  subtitleSingle: "Selected user activity",
  columns: userActivityColumns,
  data: userActivityData,
  dateKey: "date",
  dateColumnKey: "date",
  actions: { print: true },
};

export default function UserActivityReportPage() {
  return <ReportListPage config={config} />;
}
