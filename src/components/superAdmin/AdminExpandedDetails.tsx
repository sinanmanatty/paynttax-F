import { useState } from "react";

import RolesSummary from "./RolesSummary";
import { BUSINESS_CATEGORIES } from "../auth/roleGroups";

// Value -> human label lookup (e.g. "SUPERMARKET" -> "Supermarket"),
// same source BUSINESS_CATEGORIES already used by AdminForm.tsx's
// Business Category select.
const categoryLabelByValue: Record<string, string> = Object.fromEntries(
  BUSINESS_CATEGORIES.map((category) => [category.value, category.label]),
);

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
    <div>
      <div className="grid grid-cols-4 gap-4 rounded-md border border-gray-300 p-2 text-xs">
        {info?.map((item, index) =>
          item.label === "Plan" ? (
            <div key={index}>
              <p className="text-gray-400">{item.label}</p>
              <button
                type="button"
                onClick={() => setRolesOpen((open) => !open)}
                className="font-medium flex items-center gap-1"
              >
                <span>{categoryLabel}</span>
                <span className="text-[10px]">{rolesOpen ? "▲" : "▼"}</span>
              </button>
            </div>
          ) : (
            <div key={index}>
              <p className="text-gray-400">{item.label}</p>
              <p className="font-medium">{item.value}</p>
            </div>
          ),
        )}
      </div>

      {rolesOpen && <RolesSummary selectedRoles={customRoles || []} />}
    </div>
  );
}
