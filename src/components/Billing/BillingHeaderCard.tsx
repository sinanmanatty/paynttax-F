import type { PageType } from "../../types/pageTypes";
import { headerActions } from "../../config/headerActions";
import { pageTitles } from "../../config/pageTitles";
import ActionButton from "../common/ActionButton";

interface Props {
  type?: PageType;
  onCreateClick?: () => void;
  onPrintClick?: () => void;
  /** Fires for the "From Quotation" header button (action: "from_quotation"). */
  onFromQuotationClick?: () => void;
  /** Fallback for any other header action not explicitly wired above.
   *  Called with the action's `action` key (e.g. "history", "drafts", "refresh"). */
  onAction?: (action: string) => void;
  title?: string;
  docNo?: string;
  proformaNo?: string;
  proformaDate?: string;
  onDateChange?: (date: string) => void;
}

export default function BillingHeaderCard({
  type = "billing",
  onCreateClick,
  onPrintClick,
  onFromQuotationClick,
  onAction,
  title,
  docNo,
}: Props) {
  const actions = headerActions[type as keyof typeof headerActions] || [];
  const pageTitle = pageTitles[type as keyof typeof pageTitles] || "";

  const handleClick = (btn: (typeof actions)[number]) => {
    const action = "action" in btn ? btn.action : undefined;

    if (btn.label === "Create" || action === "create") return onCreateClick?.();
    if (btn.label === "Print" || action === "print") return onPrintClick?.();
    if (action === "from_quotation") return onFromQuotationClick?.();
    if (action) return onAction?.(action);
  };

  return (
    <div className="flex justify-between items-start p-4 border-b border-gray-200">
      <div>
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-semibold">{title || pageTitle}</h2>
          {docNo && (
            <span className="text-sm font-medium text-blue-600 bg-blue-50 border border-blue-200 rounded-md px-2 py-0.5">
              {docNo}
            </span>
          )}
        </div>
        <p className="text-sm text-gray-600">ABC Trading Co.</p>
        <p className="text-xs text-gray-500">
          Branch: Dubai Main · +971 4 000 000
        </p>
      </div>

      <div className="flex gap-2 flex-wrap">
        {actions.map((btn, i) => {
          const icon = "icon" in btn ? btn.icon : undefined;

          const variant =
            "variant" in btn &&
              (btn.variant === "primary" || btn.variant === "outline")
              ? btn.variant
              : undefined;

          return (
            <ActionButton
              key={i}
              label={btn.label}
              icon={icon}
              variant={variant}
              onClick={() => handleClick(btn)}
            />
          );
        })}
      </div>
    </div>
  );
}
