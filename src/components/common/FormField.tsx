import { useEffect, useState } from "react";
import SearchableSelect from "./SearchableSelect";
import SupplierSearchInput from "./SupplierSearchInput";
import { getAllCustomers } from "../../services/creations/customerService";
import { getEmployees } from "../../services/creations/employeeService";

interface FieldConfig {
  type: string;
  placeholder?: string;
  label?: string;
  colSpan?: number;
  value?: any;
  onChange?: (val: any) => void;
  readOnly?: boolean;
  inputType?: string;
}

interface Props {
  field: FieldConfig;
  formState?: Record<string, any>;
  onFormChange?: (key: string, value: any) => void;
}

// ─── Customer Select ──────────────────────────────────────────────────────────

function CustomerSelect({
  value,
  onChange,
}: {
  value: any;
  onChange: (val: any, extra: any) => void;
}) {
  const [options, setOptions] = useState<{ value: number; label: string }[]>(
    [],
  );

  useEffect(() => {
    getAllCustomers()
      .then((res) => {
        const data = res?.data ?? res ?? [];
        setOptions(
          data.map((c: any) => ({
            value: c.id,
            label: c.name || c.customer_name || `Customer #${c.id}`,
          })),
        );
      })
      .catch(() => {});
  }, []);

  return (
    <SearchableSelect
      options={options}
      placeholder="Select Customer"
      value={value}
      onChange={onChange}
    />
  );
}

// ─── Employee Select ──────────────────────────────────────────────────────────

function EmployeeSelect({
  value,
  onChange,
}: {
  value: any;
  onChange: (val: any, extra: any) => void;
}) {
  const [options, setOptions] = useState<{ value: number; label: string }[]>(
    [],
  );

  useEffect(() => {
    getEmployees()
      .then((res) => {
        const data = res?.data?.data ?? res?.data ?? [];
        setOptions(
          data.map((e: any) => ({
            value: e.id,
            label: e.name || e.employee_name || `Employee #${e.id}`,
          })),
        );
      })
      .catch(() => {});
  }, []);

  return (
    <SearchableSelect
      options={options}
      placeholder="Employee"
      value={value}
      onChange={onChange}
    />
  );
}

// ─── Main FormField ───────────────────────────────────────────────────────────

export default function FormField({
  field,
  formState = {},
  onFormChange,
}: Props) {
  const handle = (key: string, val: any) => onFormChange?.(key, val);

  // ── Supplier — full popup with code + closing balance + New Vendor button
  if (field.placeholder === "Select Supplier") {
    return (
      <SupplierSearchInput
        value={formState.supplier_id ?? null}
        label={formState.supplier_name ?? ""}
        onChange={(id, supplier) => {
          handle("supplier_id", id);
          handle("supplier_name", supplier.name);
          handle("phone", supplier.phone ?? "");
        }}
        onClear={() => {
          handle("supplier_id", null);
          handle("supplier_name", "");
          handle("phone", "");
        }}
      />
    );
  }

  // ── Customer
  if (field.placeholder === "Select Customer") {
    return (
      <CustomerSelect
        value={formState.customer_id ?? null}
        onChange={(val, opt) => {
          handle("customer_id", val);
          handle("customer_name", opt.label);
        }}
      />
    );
  }

  // ── Employee
  if (field.placeholder === "Employee") {
    return (
      <EmployeeSelect
        value={formState.employee_id ?? null}
        onChange={(val, opt) => {
          handle("employee_id", val);
          handle("employee_name", opt.label);
        }}
      />
    );
  }

  // ── Input (supports readOnly and inputType)
  if (field.type === "input") {
    const key =
      field.placeholder?.toLowerCase().replace(/\s+/g, "_") ?? "field";
    return (
      <input
        className={`w-full h-9 px-3 border border-gray-300 rounded-lg text-sm
          focus:outline-none focus:border-blue-500 placeholder:text-gray-400
          ${field.readOnly ? "bg-gray-50 text-gray-500 cursor-not-allowed" : "bg-white"}`}
        type={field.inputType ?? "text"}
        placeholder={field.placeholder}
        readOnly={field.readOnly}
        value={formState[key] ?? ""}
        onChange={(e) => !field.readOnly && handle(key, e.target.value)}
      />
    );
  }

  // ── Generic select (non-DB)
  if (field.type === "select") {
    return (
      <select className="w-full h-9 px-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-blue-500 bg-white text-gray-700">
        <option value="">{field.placeholder}</option>
      </select>
    );
  }

  // ── Date
  if (field.type === "date") {
    return (
      <div>
        <p className="text-xs text-gray-500 mb-1">{field.label}</p>
        <input
          type="date"
          className="w-full h-9 px-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-blue-500"
        />
      </div>
    );
  }

  // ── Checkbox
  if (field.type === "checkbox") {
    return (
      <div className="flex items-center gap-2">
        <input type="checkbox" id={field.label} className="w-4 h-4 rounded" />
        <label htmlFor={field.label} className="text-sm text-gray-700">
          {field.label}
        </label>
      </div>
    );
  }

  // ── VAT Toggle
  if (field.type === "toggle") {
    return (
      <div className="col-span-4 flex items-center gap-3 text-sm text-gray-700">
        <span>VAT Exclusive</span>
        <div className="w-10 h-5 bg-blue-600 rounded-full relative cursor-pointer">
          <div className="w-4 h-4 bg-white absolute right-0.5 top-0.5 rounded-full shadow" />
        </div>
        <span>VAT Inclusive</span>
      </div>
    );
  }

  // ── Filter buttons
  if (field.type === "buttons") {
    return (
      <div className="flex items-end gap-2">
        <button className="h-9 px-4 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700">
          Filter
        </button>
        <button className="h-9 px-4 border border-gray-300 text-sm rounded-lg hover:bg-gray-50">
          Clear
        </button>
      </div>
    );
  }

  return null;
}
