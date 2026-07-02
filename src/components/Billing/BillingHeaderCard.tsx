import type { PageType } from "../../types/pageTypes";
import { headerActions } from "../../config/headerActions";
import { pageTitles } from "../../config/pageTitles";
import ActionButton from "../common/ActionButton";

interface Props {
  type?: PageType;
  onCreateClick?: () => void;
  onPrintClick?: () => void;
  title?: string;
}

export default function BillingHeaderCard({
  type = "billing",
  onCreateClick,
  onPrintClick,
  title,
}: Props) {
  const actions = headerActions[type as keyof typeof headerActions] || [];
  const pageTitle = pageTitles[type as keyof typeof pageTitles] || "";

  return (
    <div className="flex justify-between items-start p-4 border-b border-gray-200">
      <div>
        <h2 className="text-lg font-semibold">{title || pageTitle}</h2>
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
              onClick={
                btn.label === "Create"
                  ? onCreateClick
                  : btn.label === "Print"
                    ? onPrintClick
                    : undefined
              }
            />
          );
        })}
      </div>
    </div>
  );
}
