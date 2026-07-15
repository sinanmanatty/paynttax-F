import { useEffect, useState } from "react";
import { X } from "lucide-react";

import { getEmployees } from "../../services/creations/employeeService";
import { getAllBranches } from "../../services/creations/branchService";

type Option = { id: number; name: string };

type Props = {
  open: boolean;
  onClose: () => void;
  title: string;
  date: string;
  onDateChange: (date: string) => void;
  formState: Record<string, any>;
  onFormChange: (key: string, value: any) => void;
  variant?: "sale" | "sales_return" | "quotation" | "sales_order" | "delivery_note";
};

const inputClass =
  "h-9 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm outline-none placeholder:text-gray-400 focus:border-blue-500";

function DrawerField({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold text-[#24395d]">
        {label}
      </span>
      {children}
    </label>
  );
}

export default function MoreSalesInfoDrawer({
  open,
  onClose,
  title,
  date,
  onDateChange,
  formState,
  onFormChange,
  variant = "sale",
}: Props) {
  const [employees, setEmployees] = useState<Option[]>([]);
  const [branches, setBranches] = useState<Option[]>([]);
  const [keepInfo, setKeepInfo] = useState(false);

  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    getEmployees()
      .then((response) => {
        const rows = response?.data?.data ?? response?.data ?? [];
        setEmployees(
          rows.map((employee: any) => ({
            id: employee.id,
            name: employee.name ?? employee.employee_name ?? `Employee #${employee.id}`,
          })),
        );
      })
      .catch(() => setEmployees([]));

    getAllBranches()
      .then((response) => {
        const rows = response?.data?.data ?? response?.data ?? [];
        setBranches(
          rows.map((branch: any) => ({
            id: branch.id,
            name: branch.name ?? branch.branch_name ?? `Branch #${branch.id}`,
          })),
        );
      })
      .catch(() => setBranches([]));

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  if (!open) return null;

  const isSalesReturn = variant === "sales_return";
  const isQuotation = variant === "quotation";
  const isSalesOrder = variant === "sales_order";
  const isDeliveryNote = variant === "delivery_note";
  const defaultSeries = isSalesReturn
    ? "BL SALE RETURN"
    : isQuotation
      ? "QT-Series"
      : isSalesOrder
        ? "SO-Series"
        : isDeliveryNote
          ? "DN-Series"
      : "BL-SALE";

  const dueDate = (() => {
    const value = new Date(`${date}T00:00:00`);
    const days = Number(formState.credit_period || 0);
    if (Number.isNaN(value.getTime())) return "";
    value.setDate(value.getDate() + (Number.isFinite(days) ? days : 0));
    return value.toLocaleDateString("en-GB");
  })();

  const handleBranchChange = (branchId: string) => {
    const branch = branches.find((item) => String(item.id) === branchId);
    onFormChange("branch_id", branchId);
    onFormChange("branch_name", branch?.name || "");
  };

  return (
    <>
      <button
        type="button"
        aria-label="Close more info"
        onClick={onClose}
        className="fixed inset-0 z-40 cursor-default bg-black/30 backdrop-blur-sm"
      />
      <aside className="fixed right-0 top-0 z-50 flex h-full w-[470px] max-w-full flex-col bg-white font-sans shadow-xl">
        <header className="flex h-13 items-center justify-between bg-[#24395d] px-4 text-white">
          <h2 className="text-base font-semibold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-md hover:bg-white/10"
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </header>

        <div className="flex-1 space-y-3 p-4 text-sm">
          <DrawerField label="Date">
            <input type="date" value={date} onChange={(event) => onDateChange(event.target.value)} className={inputClass} />
          </DrawerField>
          <DrawerField label="Series">
            <select value={formState.series || defaultSeries} onChange={(event) => onFormChange("series", event.target.value)} className={inputClass}>
              <option value={defaultSeries}>{defaultSeries}</option>
            </select>
          </DrawerField>
          {isQuotation && (
            <DrawerField label="Stock Location">
              <select value={formState.branch_id || ""} onChange={(event) => handleBranchChange(event.target.value)} className={inputClass}>
                <option value="">IN Store</option>
                {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
              </select>
            </DrawerField>
          )}
          <DrawerField label="User">
            <select value={formState.user || "1231231231"} onChange={(event) => onFormChange("user", event.target.value)} className={inputClass}>
              <option value="1231231231">1231231231</option>
            </select>
          </DrawerField>
          <DrawerField label="Employee">
            <select value={formState.employee_id || ""} onChange={(event) => onFormChange("employee_id", event.target.value)} className={inputClass}>
              <option value="">Default</option>
              {employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.name}</option>)}
            </select>
          </DrawerField>
          {!isSalesReturn && !isQuotation && !isSalesOrder && !isDeliveryNote && (
            <DrawerField label="Credit Period (Days)">
              <div className="grid grid-cols-[1fr_100px] items-center gap-3">
                <input type="number" min="0" value={formState.credit_period || ""} onChange={(event) => onFormChange("credit_period", event.target.value)} placeholder="Credit Period (Days)" className={inputClass} />
                <span className="font-semibold text-[#24395d]">{dueDate}</span>
              </div>
            </DrawerField>
          )}
          {!isQuotation && (
            <DrawerField label="Stock Location">
              <select value={formState.branch_id || ""} onChange={(event) => handleBranchChange(event.target.value)} className={inputClass}>
                <option value="">IN Store</option>
                {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
              </select>
            </DrawerField>
          )}
          {!isQuotation && !isSalesOrder && !isDeliveryNote && (
            <DrawerField label={isSalesReturn ? "Sale Return Ledger" : "Sales Ledger"}>
              <select value={formState.sales_ledger || (isSalesReturn ? "SALE RETURN" : "SALE")} onChange={(event) => onFormChange("sales_ledger", event.target.value)} className={inputClass}>
                <option value={isSalesReturn ? "SALE RETURN" : "SALE"}>
                  {isSalesReturn ? "SALE RETURN" : "SALE"}
                </option>
              </select>
            </DrawerField>
          )}
          {!isSalesReturn && (
            <DrawerField label="Pricelist">
              <select value={formState.pricelist || "Default"} onChange={(event) => onFormChange("pricelist", event.target.value)} className={inputClass}>
                <option value="Default">Default</option>
              </select>
            </DrawerField>
          )}
        </div>

        <footer className="flex items-center gap-4 bg-[#24395d] p-4 text-white">
          <button type="button" onClick={onClose} className="h-10 min-w-40 rounded-md bg-[#087ec4] px-6 text-sm font-semibold hover:bg-[#056ca9]">Done</button>
          <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
            <input type="checkbox" checked={keepInfo} onChange={(event) => setKeepInfo(event.target.checked)} className="h-4 w-4 accent-[#087ec4]" />
            Keep the same info for next invoice
          </label>
        </footer>
      </aside>
    </>
  );
}
