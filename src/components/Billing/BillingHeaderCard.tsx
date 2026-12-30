import { useState } from "react";
import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useLanguage } from "../../i18n";

import type { PageType } from "../../types/pageTypes";
import { headerActions } from "../../config/headerActions";
import { pageTitles } from "../../config/pageTitles";
import ActionButton from "../common/ActionButton";

interface Props {
  type?: PageType;
  onCreateClick?: () => void;
  onPrintClick?: () => void;
  onFromQuotationClick?: () => void;
  onAction?: (action: string) => void;
  title?: string;
  /** Beside the title, e.g. a chip that says whether the page is in use. */
  titleExtra?: ReactNode;
  docNo?: string;
  basicOpen?: boolean;
  advancedOpen?: boolean;
  onBasicOpenChange?: (open: boolean) => void;
  onAdvancedOpenChange?: (open: boolean) => void;
  showDropdownControls?: boolean;
  basicInfo?: ReactNode;
  hiddenActions?: string[];
}

const REPORT_ROUTES: Partial<Record<PageType, string>> = {
  service_invoice: "/report/service-report",
  sales_return: "/report/sales-return-report",
  purchase_return: "/report/purchase-return-report",
  stock_adjustment_create: "/report/stock-adjustment-report",
};

const PRINT_SETTINGS_TYPES = new Set<PageType>([
  "service_invoice",
  "sales_return",
  "quotation",
  "sales_order",
  "delivery_note",
  "proforma_invoice",
  "purchase_return",
  "stock_adjustment_create",
]);

export default function BillingHeaderCard({
  type = "billing",
  onCreateClick,
  onPrintClick,
  onFromQuotationClick,
  onAction,
  title,
  titleExtra,
  docNo,
  basicOpen: controlledBasicOpen,
  advancedOpen: controlledAdvancedOpen,
  onBasicOpenChange,
  onAdvancedOpenChange,
  showDropdownControls = false,
  basicInfo,
  hiddenActions = [],
}: Props) {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [internalAdvancedOpen, setInternalAdvancedOpen] = useState(true);
  const [internalBasicOpen, setInternalBasicOpen] = useState(true);
  const actions = headerActions[type as keyof typeof headerActions] || [];
  const pageTitle = pageTitles[type as keyof typeof pageTitles] || "";
  const advancedOpen = controlledAdvancedOpen ?? internalAdvancedOpen;
  const basicOpen = controlledBasicOpen ?? internalBasicOpen;

  const handleClick = (btn: (typeof actions)[number]) => {
    const action = "action" in btn ? btn.action : undefined;

    if (btn.label === "Create" || action === "create") return onCreateClick?.();
    if (btn.label === "Print" || action === "print") {
      if (PRINT_SETTINGS_TYPES.has(type)) return navigate("/settings/print");
      return onPrintClick?.();
    }
    if (action === "report" && REPORT_ROUTES[type]) {
      return navigate(REPORT_ROUTES[type]!);
    }
    if (action === "from_quotation") return onFromQuotationClick?.();
    if (action) return onAction?.(action);
  };

  const toggleAdvancedOpen = () => {
    const next = !advancedOpen;
    onAdvancedOpenChange?.(next);
    if (controlledAdvancedOpen === undefined) setInternalAdvancedOpen(next);
  };

  const toggleBasicOpen = () => {
    const next = !basicOpen;
    onBasicOpenChange?.(next);
    if (controlledBasicOpen === undefined) setInternalBasicOpen(next);
  };

  return (
    <div className="flex flex-col gap-3 border-b border-gray-200 px-3 py-3 sm:px-4 md:flex-row md:flex-wrap md:items-start md:justify-between md:gap-4">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <h2 className="break-words text-base font-semibold text-[#102c57] sm:text-lg">
            {t(title || pageTitle)}
          </h2>
          {docNo && (
            <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-sm font-medium text-blue-600">
              {docNo}
            </span>
          )}
          {titleExtra}
        </div>

      </div>

      <div className={`flex w-full max-w-full flex-col items-stretch gap-2 md:items-end ${titleExtra ? "md:ml-auto md:w-auto" : "md:w-[760px]"}`}>
        {showDropdownControls && (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={toggleAdvancedOpen}
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0146AD] text-white shadow-sm transition-colors hover:bg-[#003f98]"
              title={t(
                advancedOpen ? "Hide advanced info" : "Show advanced info",
              )}
            >
              {advancedOpen ? (
                <ChevronUp size={18} />
              ) : (
                <ChevronDown size={18} />
              )}
            </button>
            <button
              type="button"
              onClick={toggleBasicOpen}
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0146AD] text-white shadow-sm transition-colors hover:bg-[#003f98]"
              title={t(basicOpen ? "Hide basic info" : "Show basic info")}
            >
              {basicOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
            </button>
          </div>
        )}

        {basicInfo && basicOpen && basicInfo}

        {(!showDropdownControls || basicOpen) && (
          <div className="flex flex-wrap justify-start gap-2 md:justify-end">
            {actions.filter((btn) => {
              const action = "action" in btn ? btn.action : undefined;
              return !action || !hiddenActions.includes(action);
            }).map((btn, i) => {
              const icon = ("icon" in btn ? btn.icon : undefined) as ReactNode;
              const iconOnly = "iconOnly" in btn ? Boolean(btn.iconOnly) : false;
              const variant =
                "variant" in btn &&
                (btn.variant === "primary" || btn.variant === "outline")
                  ? btn.variant
                  : undefined;

              return (
                <ActionButton
                  key={i}
                  label={t(btn.label)}
                  icon={icon}
                  iconOnly={iconOnly}
                  variant={variant}
                  onClick={() => handleClick(btn)}
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
