import { useEffect, useState } from "react";
import Select from "react-select";
import { Plus } from "lucide-react";
import {
  getEmployees,
  createEmployee,
} from "../../services/creations/employeeService";
import { getResponseList } from "../../utils/apiResponse";
import RightDrawer from "../common/RightDrawer";
import EmployeeForm from "./employeeForm";
import { useAuthStore } from "../../store/authStore";
import { canManageEmployees } from "../../utils/permissionAliases";
import { apiErrorMessage } from "../../utils/apiError";

interface VehicleFormProps {
  mode?: "create" | "edit";
  initialData?: any;
  setFormData?: (data: any) => void;
}

export default function VehicleForm({
  mode = "create",
  initialData,
  setFormData,
}: VehicleFormProps) {
  const [form, setForm] = useState({
    name: "",
    number: "",
    driver: "",
    employee: "",
    series: "",
    rto: "",
    additional_info: "",
  });

  const [employeeOptions, setEmployeeOptions] = useState<
    { value: string; label: string }[]
  >([]);
  const [openEmployeeDrawer, setOpenEmployeeDrawer] = useState(false);
  const [employeeFormData, setEmployeeFormData] = useState<any>(null);
  const [employeeFormKey, setEmployeeFormKey] = useState(0);
  const [savingEmployee, setSavingEmployee] = useState(false);
  const canAddEmployee = useAuthStore((state) => canManageEmployees(state.role, state.permissions));

  const loadEmployees = async () => {
    try {
      const res = await getEmployees();
      const options = getResponseList<any>(res).map((emp) => ({
        value: emp.name,
        label: emp.name,
      }));
      setEmployeeOptions(options);
    } catch (err) {
      console.log(err);
    }
  };

  useEffect(() => {
    loadEmployees();
  }, []);

  useEffect(() => {
    if (mode === "edit" && initialData) {
      setForm({
        name: initialData.name ?? "",
        number: initialData.number ?? "",
        driver: initialData.driver ?? "",
        employee: initialData.employee ?? "",
        series: initialData.series ?? "",
        rto: initialData.rto ?? "",
        additional_info: initialData.additional_info ?? "",
      });
    } else if (mode === "create") {
      setForm({
        name: "",
        number: "",
        driver: "",
        employee: "",
        series: "",
        rto: "",
        additional_info: "",
      });
    }
  }, [mode, initialData]);

  useEffect(() => {
    setFormData?.(form);
  }, [form, setFormData]);

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >,
  ) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleCreateEmployee = async () => {
    if (savingEmployee) return;
    if (!employeeFormData?.name?.trim()) {
      alert("Employee name is required.");
      return;
    }
    setSavingEmployee(true);
    try {
      const payload = {
        code: employeeFormData?.code || "",
        name: employeeFormData?.name || "",
        local_name: employeeFormData?.local_name || "",
        mobile: employeeFormData?.mobile || "",
        email: employeeFormData?.email || "",
        address: employeeFormData?.address || "",
      };
      await createEmployee(payload);
      await loadEmployees();
      // Auto-select the newly created employee
      setForm((prev) => ({ ...prev, employee: payload.name.trim() }));
      setEmployeeFormData(null);
      setEmployeeFormKey((key) => key + 1);
      setOpenEmployeeDrawer(false);
    } catch (err: any) {
      alert(apiErrorMessage(err, "Failed to create employee"));
    } finally {
      setSavingEmployee(false);
    }
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 p-4 overflow-y-auto space-y-4 text-sm">
        <div>
          <label className="label">Vehicle Name</label>
          <input
            name="name"
            className="input"
            placeholder="Enter vehicle name"
            value={form.name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="label">Vehicle No</label>
          <input
            name="number"
            className="input"
            placeholder="e.g. MH 12 AB 1234"
            value={form.number}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="label">Driver</label>
          <input
            name="driver"
            className="input"
            placeholder="Enter driver name"
            value={form.driver}
            onChange={handleChange}
          />
        </div>

        {/* EMPLOYEE WITH PLUS BUTTON */}
        <div>
          <label className="label">Employee</label>
          <div className="flex items-center gap-2">
            <div className="flex-1">
              <Select
                options={employeeOptions}
                placeholder="Select Employee"
                isSearchable
                isClearable
                value={
                  employeeOptions.find((o) => o.value === form.employee) || null
                }
                onChange={(selected) =>
                  setForm((prev) => ({
                    ...prev,
                    employee: selected?.value || "",
                  }))
                }
              />
            </div>
            {canAddEmployee && (
              <button
                type="button"
                aria-label="New employee"
                onClick={() => {
                  setEmployeeFormData(null);
                  setEmployeeFormKey((key) => key + 1);
                  setOpenEmployeeDrawer(true);
                }}
                className="w-9 h-9 flex items-center justify-center rounded-md bg-blue-600 text-white hover:bg-blue-700 shrink-0"
              >
                <Plus className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <div>
          <label className="label">Series</label>
          <input
            name="series"
            className="input"
            placeholder="Enter series"
            value={form.series}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="label">RTO</label>
          <input
            name="rto"
            className="input"
            placeholder="Enter RTO code"
            value={form.rto}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="label">Additional Info</label>
          <textarea
            name="additional_info"
            className="input h-20 resize-none"
            placeholder="Enter any additional details"
            value={form.additional_info}
            onChange={handleChange}
          />
        </div>
      </div>

      {/* NESTED EMPLOYEE DRAWER */}
      <RightDrawer
        open={openEmployeeDrawer}
        onClose={() => {
          setOpenEmployeeDrawer(false);
          setEmployeeFormData(null);
          setEmployeeFormKey((key) => key + 1);
        }}
        title="Create Employee"
        submitLabel="CREATE"
        onSubmit={handleCreateEmployee}
        submitDisabled={savingEmployee}
      >
        <EmployeeForm
          key={employeeFormKey}
          mode="create"
          setFormData={setEmployeeFormData}
        />
      </RightDrawer>
    </div>
  );
}
