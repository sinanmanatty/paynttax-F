import { useNavigate } from "react-router-dom";

import Layout from "../layout/Layout";
import Breadcrumb from "../common/Breadcrumb";
import MineWhiteBody from "../common/mineWhiteBody";
import BillingHeaderCard from "../Billing/BillingHeaderCard";
import SearchAndNavigateRow from "../Billing/SearchAndNavigateRow";
import NormalTable, {
  type Column,
  type TableActions,
} from "../Billing/NormalTable";
import { useTableFilter } from "../hooks/useTableFilter";
import { usePrintModal } from "../../context/PrintModalContext";
import { useLanguage } from "../../i18n";

export type ReportPageConfig = {
  /** Used for Breadcrumb and BillingHeaderCard type */
  breadcrumbType: string;
  /** Print modal title */
  title: string;
  /** Optional badge shown next to the page title */
  docNo?: string;
  /** Print subtitle for full-table print */
  subtitle: string;
  /** Print subtitle for single-row print (defaults to subtitle) */
  subtitleSingle?: string;
  /** Static columns array or factory that returns one */
  columns: Column<any>[] | (() => Column<any>[]);
  /** Static data array or factory that returns one */
  data: any[] | (() => any[]);
  /** Key used for date-range filtering */
  dateKey?: string;
  /** Column key that gets format:"date" in printColumns (defaults to dateKey ?? "date") */
  dateColumnKey?: string;
  /** Column keys formatted as currency with right-align in print */
  amountKeys?: string[];
  /** Column keys formatted as number with right-align in print (e.g. taxPercent) */
  numberKeys?: string[];
  /** Column keys shown in the NormalTable totals row and computed for print */
  totalKeys?: string[];
  /** Navigates to this route when create button is clicked */
  createRoute?: string;
  expandable?: boolean;
  renderExpanded?: (row: any) => React.ReactNode;
  actions?: TableActions;
  onActionClick?: (type: string, row: any) => void;
  onFilterChange?: (filters: any) => void;
  initialFilters?: { fromDate?: string; toDate?: string };
  serverDateFilter?: boolean;
  pagination?: boolean;
};

export default function ReportListPage({ config }: { config: ReportPageConfig }) {
  const navigate = useNavigate();
  const { openPrintForm } = usePrintModal();
  const { t } = useLanguage();

  const resolvedColumns: Column<any>[] =
    typeof config.columns === "function" ? config.columns() : config.columns;

  const resolvedData: any[] =
    typeof config.data === "function" ? config.data() : config.data;

  const { filteredData, applyFilter } = useTableFilter(resolvedData);

  const filterColumns = resolvedColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({ key: col.key as string, label: t(col.label as string) }));

  const dateColKey = config.dateColumnKey ?? config.dateKey ?? "date";
  const amountKeys = config.amountKeys ?? [];
  const numberKeys = config.numberKeys ?? [];
  const totalKeys = config.totalKeys ?? [];

  const printColumns = resolvedColumns
    .filter((col) => col.key && col.label)
    .map((col) => {
      const key = col.key as string;
      const isAmount = amountKeys.includes(key);
      const isNumber = numberKeys.includes(key);
      const isDate = key === dateColKey;
      return {
        key,
        label: t(col.label as string),
        align: isAmount || isNumber ? ("right" as const) : ("left" as const),
        format: isDate
          ? ("date" as const)
          : isAmount
            ? ("currency" as const)
            : isNumber
              ? ("number" as const)
              : ("text" as const),
      };
    });

  const totals =
    totalKeys.length > 0
      ? Object.fromEntries(
          totalKeys.map((key) => [
            key,
            filteredData.reduce((sum, row) => sum + (row.isSummary ? 0 : Number(row[key] || 0)), 0),
          ]),
        )
      : undefined;

  const handlePrintReport = () => {
    openPrintForm("report", {
      title: t(config.title),
      subtitle: t(config.subtitle),
      columns: printColumns,
      rows: filteredData,
      ...(totals ? { totals } : {}),
    });
  };

  const handlePrintSingleRow = (row: any) => {
    openPrintForm("report", {
      title: t(config.title),
      subtitle: t(config.subtitleSingle ?? config.subtitle),
      columns: printColumns,
      rows: [row],
    });
  };

  const actions = config.actions ?? { print: true };
  const showActions = Object.values(actions).some(Boolean);

  return (
    <Layout>
      <div className="flex min-h-[calc(100vh-96px)] flex-col space-y-3">
        <Breadcrumb type={config.breadcrumbType as any} />

        <MineWhiteBody>
          <div className="flex min-h-[calc(100vh-112px)] flex-col">
            <BillingHeaderCard
              type={config.breadcrumbType as any}
              title={t(config.title)}
              docNo={config.docNo}
              onCreateClick={
                config.createRoute ? () => navigate(config.createRoute!) : undefined
              }
              onPrintClick={handlePrintReport}
            />

            <SearchAndNavigateRow
              columns={filterColumns}
              showDate
              initialFromDate={config.initialFilters?.fromDate}
              initialToDate={config.initialFilters?.toDate}
              onFilter={(filters) => {
                config.onFilterChange?.(filters);
                applyFilter({
                  ...filters,
                  dateKey: config.serverDateFilter ? undefined : config.dateKey ?? "date",
                });
              }}
            />

            <div className="flex min-h-0 w-full flex-1 p-4">
              <NormalTable
                columns={resolvedColumns}
                data={filteredData}
                expandable={config.expandable}
                renderExpanded={config.renderExpanded}
                showActions={showActions}
                pagination={config.pagination ?? true}
                actions={actions}
                onActionClick={(type, row) => {
                  if (type === "print") handlePrintSingleRow(row);
                  config.onActionClick?.(type, row);
                }}
                showTotal={totalKeys.length > 0}
                totalKeys={totalKeys.length > 0 ? totalKeys : undefined}
              />
            </div>
          </div>
        </MineWhiteBody>
      </div>
    </Layout>
  );
}
