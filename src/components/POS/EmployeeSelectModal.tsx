import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { backdropDismiss } from "../../utils/backdropDismiss";

interface Employee {
  id: number;
  name: string;
}

interface EmployeeModalProps {
  open: boolean;
  onClose: () => void;
  onSelect: (employee: Employee) => void;
  employees?: Employee[];
  onNewEmployee?: () => void;
}

const defaultEmployees: Employee[] = [];

export function EmployeeModal({
  open,
  onClose,
  onSelect,
  employees = defaultEmployees,
  onNewEmployee,
}: EmployeeModalProps) {
  const [search, setSearch] = useState("");

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    document.body.style.overflow = open ? "hidden" : "";
    if (open) document.addEventListener("keydown", handleKey);

    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;

  const filtered = employees.filter((employee) => {
    const term = search.trim().toLowerCase();
    if (!term) return true;

    return employee.name.toLowerCase().includes(term);
  });

  return (
    <div {...backdropDismiss(onClose)} className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/18 backdrop-blur-[3px]">
      <section
        className="flex h-[592px] w-[450px] origin-center flex-col rounded-md bg-white px-[35px] py-[26px] shadow-[0_18px_45px_rgba(15,23,42,0.18)]"
        style={{ transform: "scale(0.8)" }}
      >
        <h2 className="text-base font-bold text-[#081b3f]">Choose Employee</h2>

        <div className="relative mt-[25px]">
          <Search
            size={22}
            strokeWidth={2.5}
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#24395d]"
          />
          <input
            type="text"
            placeholder="Search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="h-10 w-full rounded-md border border-slate-300 bg-slate-50 pl-13 pr-4 text-base text-[#081b3f] outline-none placeholder:text-slate-400 focus:border-[#0146AD] focus:bg-white"
            autoFocus
          />
        </div>

        <div className="mt-4 min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
          {filtered.map((employee) => (
            <button
              key={employee.id}
              type="button"
              onClick={() => {
                onSelect(employee);
                onClose();
              }}
              className="flex h-[53px] w-full items-center rounded-lg border border-slate-900 bg-white px-5 text-left text-base text-[#081b3f] transition hover:border-[#0146AD] hover:bg-blue-50"
            >
              {employee.name}
            </button>
          ))}
        </div>

        <div className="mt-5 flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-md bg-[#ff1744] px-5 text-sm font-bold text-white transition hover:bg-[#e5123c]"
          >
            Close
          </button>

          {onNewEmployee && (
            <button
              type="button"
              onClick={onNewEmployee}
              className="h-9 rounded-md bg-[#0146AD] px-5 text-sm font-bold text-white transition hover:bg-[#003f98]"
            >
              New Employee
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
