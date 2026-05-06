import type { PageType } from "../../types/pageTypes";
import { headerActions } from "../../config/headerActions";
import { pageTitles } from "../../config/pageTitles";
import ActionButton from "../common/ActionButton";

interface Props {
  type?: PageType;
  onCreateClick?: () => void;
  title?: string;
}

export default function BillingHeaderCard({
  type = "billing",
  onCreateClick,
  title,
}: Props) {
  const actions = headerActions[type] || [];

  return (
    <div className="flex justify-between items-start p-4 border-b border-gray-200">

      {/* LEFT */}
      <div>
        <h2 className="text-lg font-semibold">
          {title || pageTitles[type]}
        </h2>

        <p className="text-sm text-gray-600">
          ABC Trading Co.
        </p>

        <p className="text-xs text-gray-500">
          Branch: Dubai Main · +971 4 000 000
        </p>
      </div>

      {/* RIGHT */}
      <div className="flex gap-2 flex-wrap">
        {actions.map((btn, i) => (
          <ActionButton
            key={i}
            label={btn.label}
            icon={btn.icon}
            variant={btn.variant}
            onClick={
              btn.label === "Create"
                ? onCreateClick
                : undefined
            }
          />
        ))}
      </div>
    </div>
  );
}