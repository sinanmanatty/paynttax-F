import { useState } from "react";

import RolesSummary from "./RolesSummary";
import { BUSINESS_CATEGORIES } from "../auth/roleGroups";

// Value -> human label lookup (e.g. "SUPERMARKET" -> "Supermarket"),
// same source BUSINESS_CATEGORIES already used by AdminForm.tsx's
// Business Category select.
const categoryLabelByValue: Record<string, string> = Object.fromEntries(
  BUSINESS_CATEGORIES.map((category) => [category.value, category.label]),
);

const fullWidthLabels = new Set([
  "Company Name",
  "Company Local Name",
  "Email",
  "Address",
]);

type InfoItem = {
  label: string;
  value: any;
};

type Props = {
  // Same info[] shape both AdminPage.tsx (Admin details) and
  // AdminRequestsPage.tsx (Admin Requests details) already build --
  // rendered unchanged except the "Plan" row, which becomes the
  // expand/collapse trigger for the Roles/permissions section below.
  info: InfoItem[];
  businessCategory?: string | null;
  customRoles?: string[];
};

// Shared expanded-row content for Admin details (Admin page) and Admin
// Requests details -- same info grid as before, but the Roles/permissions
// section (RolesSummary) is collapsed by default and only shown after
// clicking the arrow next to the Plan value.
export default function AdminExpandedDetails({
  info,
  businessCategory,
  customRoles,
}: Props) {
  const [rolesOpen, setRolesOpen] = useState(false);

  const categoryLabel = businessCategory
    ? categoryLabelByValue[businessCategory] || businessCategory
    : "-";

  return (
    <div className="w-full min-w-0">
      <div className="grid w-full min-w-0 grid-cols-1 gap-x-5 gap-y-3 rounded-lg bg-white p-3 text-sm min-[360px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 xl:border xl:border-gray-300">
        {info?.map((item, index) =>
          item.label === "Plan" ? (
            <div key={index} className="min-w-0">
              <p className="text-xs text-gray-500">{item.label}</p>
              <button
                type="button"
                onClick={() => setRolesOpen((open) => !open)}
                className="flex min-h-11 min-w-0 items-center gap-1 text-start font-medium xl:min-h-0"
              >
                <span>{categoryLabel}</span>
                <span className="text-[10px]">{rolesOpen ? "▲" : "▼"}</span>
              </button>
            </div>
          ) : (
            <div
              key={index}
              className={`min-w-0 ${fullWidthLabels.has(item.label) ? "min-[360px]:col-span-2 lg:col-span-3 xl:col-span-2" : ""}`}
            >
              <p className="text-xs text-gray-500">{item.label}</p>
              <p className="break-words font-medium text-slate-800">
                {item.value}
              </p>
            </div>
          ),
        )}
      </div>

      {rolesOpen && <RolesSummary selectedRoles={customRoles || []} />}
    </div>
  );
}
