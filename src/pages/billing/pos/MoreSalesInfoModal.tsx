import { useEffect } from "react";
import { X } from "lucide-react";
import Select from "../../../components/common/Select";
import { backdropDismiss } from "../../../utils/backdropDismiss";

export type SalesInfo = {
  date: string;
  employee: string;
  stockLocation: string;
  stockLocationId: number | null;
};

export default function MoreSalesInfoModal({
  open,
  value,
  onChange,
  onClose,
  employees,
  selectedEmployee,
  onEmployeeSelect,
}: {
  open: boolean;
  value: SalesInfo;
  onChange: (value: SalesInfo) => void;
  onClose: () => void;
  employees: any[];
  selectedEmployee: any;
  onEmployeeSelect: (employee: any | null) => void;
}) {
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  if (!open) return null;

  const update = (key: keyof SalesInfo, nextValue: string) => {
    onChange({ ...value, [key]: nextValue });
  };

  const employeeOptions = [
    "Default",
    ...employees
      .map((employee) => employee.name || employee.employee_name)
      .filter(Boolean),
  ];

  const updateEmployee = (nextValue: string) => {
    if (nextValue === "Default") {
      onEmployeeSelect(null);
      onChange({ ...value, employee: "Default" });
      return;
    }

    const employee = employees.find(
      (item) => (item.name || item.employee_name) === nextValue,
    );

    onEmployeeSelect(employee || null);
    onChange({ ...value, employee: nextValue });
  };

  return (
    <div {...backdropDismiss(onClose)} className="fixed inset-0 z-1000 flex justify-end bg-black/30 backdrop-blur-sm">
      <aside className="flex h-full w-full max-w-117.5 flex-col bg-white shadow-xl">
        <header className="flex items-center justify-between bg-[#24395d] px-4 py-3 text-white">
          <h2 className="text-sm font-semibold">More Sales Info</h2>

          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-md transition hover:bg-white/10"
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </header>

        <div className="flex-1 space-y-4 overflow-y-auto p-4 text-sm">
          <InfoInput
            label="Date"
            type="date"
            value={value.date}
            onChange={(nextValue) => update("date", nextValue)}
          />

          <InfoSelect
            label="Employee"
            value={
              selectedEmployee?.name ||
              selectedEmployee?.employee_name ||
              value.employee
            }
            options={employeeOptions}
            onChange={updateEmployee}
          />

          <label className="block">
            <span className="mb-1 block text-sm font-semibold text-[#263955]">Stock Location</span>
            <input
              value={value.stockLocation || "Not set"}
              readOnly
              disabled
              className="input"
              title="Change your stock location from a Sales page header"
            />
          </label>
        </div>

        <footer className="flex gap-3 bg-[#24395d] p-4">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-md bg-[#0146AD] py-2 text-sm font-semibold text-white transition hover:bg-[#003f98]"
          >
            Done
          </button>
        </footer>
      </aside>
    </div>
  );
}

function InfoInput({
  label,
  type = "text",
  value,
  onChange,
}: {
  label: string;
  type?: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold text-[#263955]">
        {label}
      </span>

      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="input"
      />
    </label>
  );
}

function InfoSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold text-[#263955]">
        {label}
      </span>

      <Select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="input bg-white"
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </Select>
    </label>
  );
}
