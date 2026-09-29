// ─────────────────────────────────────────────────────────────────────────────
// components/Billing/FilterForm.tsx  (your existing BillingForm / FilterForm)
//
// PROBLEM: Component only accepted `type` prop.
// FIX:     Add `formState` and `onFormChange` to Props and pass them to FormField.
// ─────────────────────────────────────────────────────────────────────────────

import { formConfig } from "../../config/formConfig";
import FormField from "../common/FormField";
import type { PageType } from "../../types/pageTypes";
import Select from "../common/Select";

// ── Updated Props interface ───────────────────────────────────────────────────

interface Props {
  type: PageType;
  formState?: Record<string, any>;
  onFormChange?: (key: string, value: any) => void;
  basicOpen?: boolean;
  advancedOpen?: boolean;
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function FilterForm({
  type,
  formState = {},
  onFormChange,
  basicOpen = true,
  advancedOpen = true,
}: Props) {
  const config = formConfig[type] || formConfig.billing;

  // Stock has its own custom layout — no generic form fields
  if (config.custom === "stock") {
    return (
      <div className="space-y-3">
        <div className="flex justify-between">
          <input className="input w-[250px]" placeholder="Search..." />
          <div className="text-xs flex gap-2">
            <span>1</span>
            <span className="bg-blue-600 text-white px-2">2</span>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Select className="input">
            <option>Category</option>
          </Select>
          <Select className="input">
            <option>Status</option>
          </Select>
        </div>
      </div>
    );
  }

  // Sections layout (purchase_return, sales_return, etc.)
  if (config.sections) {
    return (
      <div className="space-y-3">
        {config.sections.map((sec: any, i: number) => (
          <div key={i} className={`grid grid-cols-${config.grid ?? 4} gap-3`}>
            {sec.fields.map((f: any, j: number) => (
              <div key={j} className={f.colSpan ? `col-span-${f.colSpan}` : ""}>
                <FormField
                  field={f}
                  formState={formState}
                  onFormChange={onFormChange}
                />
              </div>
            ))}
          </div>
        ))}
      </div>
    );
  }

  // Standard flat fields layout
  return (
    <div className={`grid grid-cols-${config.grid ?? 4} gap-3`}>
      {config.fields
        .filter((_: any, i: number) => (i < 4 ? basicOpen : advancedOpen))
        .map((f: any, i: number) => (
        <div key={i} className={f.colSpan ? `col-span-${f.colSpan}` : ""}>
          <FormField
            field={f}
            formState={formState}
            onFormChange={onFormChange}
          />
        </div>
      ))}
    </div>
  );
}
