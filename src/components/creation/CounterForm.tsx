import { useEffect, useState } from "react";
import Select from "../common/Select";
import { getAllBranches } from "../../services/creations/branchService";
import { getResponseList } from "../../utils/apiResponse";
import { useAuthStore } from "../../store/authStore";

interface CounterFormProps {
  mode?: "create" | "edit";
  initialData?: any;
  setFormData?: (data: any) => void;
}

type CounterFormState = {
  name: string;
  code: string;
  branch_id: string;
  is_active: boolean;
  local_name: string;
  display_order: number;
};

const EMPTY: CounterFormState = { name: "", code: "", branch_id: "", is_active: true, local_name: "", display_order: 1 };

/**
 * A billing counter of a branch (Counter 1, Counter 2 ...). Its short code is printed on the counter's offline bill
 * numbers. A cashier opens a counter in the POS with the cash in its drawer and closes it by counting the cash.
 */
export default function CounterForm({ mode = "create", initialData, setFormData }: CounterFormProps) {
  const role = useAuthStore((state) => state.role);
  const [form, setForm] = useState<CounterFormState>(EMPTY);
  const [branches, setBranches] = useState<Array<{ id: number; name: string }>>([]);

  useEffect(() => {
    if (role !== "admin") return;                 // a branch user's counters are always in their own branch
    let active = true;
    getAllBranches()
      .then((body) => {
        if (!active) return;
        const list = getResponseList<{ id: number; name: string; status?: string }>(body)
          .filter((b) => !b.status || b.status === "Active");
        setBranches(list);
        if (mode === "create" && list.length === 1) {
          setForm((prev) => (prev.branch_id ? prev : { ...prev, branch_id: String(list[0].id) }));
        }
      })
      .catch(() => setBranches([]));
    return () => { active = false; };
  }, [role, mode]);

  useEffect(() => {
    if (mode === "edit" && initialData) {
      setForm({
        name: initialData.name ?? "",
        code: initialData.code ?? "",
        branch_id: initialData.branch_id ? String(initialData.branch_id) : "",
        is_active: initialData.is_active ?? true,
        local_name: initialData.local_name ?? "",
        display_order: initialData.display_order ?? 1,
      });
    } else if (mode === "create") {
      setForm(EMPTY);
    }
  }, [mode, initialData]);

  useEffect(() => {
    setFormData?.(form);
  }, [form, setFormData]);

  const set = (key: keyof CounterFormState, value: any) => setForm((prev) => ({ ...prev, [key]: value }));
  const inUse = mode === "edit" && initialData?.open_shift;

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-sm">
        <div>
          <label className="block mb-1">Counter Name</label>
          <input
            name="name"
            className="input"
            placeholder="e.g. Counter 1"
            value={form.name}
            onChange={(e) => set("name", e.target.value)}
          />
        </div>

        <div>
          <label className="block mb-1">Counter Code</label>
          <input
            name="code"
            className="input uppercase"
            placeholder="e.g. C1"
            maxLength={12}
            value={form.code}
            onChange={(e) => set("code", e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
          />
          <p className="mt-1 text-xs text-gray-500">Short and unique. Printed on this counter's offline bill numbers.</p>
        </div>

        {role === "admin" ? (
          <div>
            <label className="block mb-1">Branch</label>
            <Select
              name="branch_id"
              className="input"
              value={form.branch_id}
              disabled={Boolean(inUse)}
              onChange={(e) => set("branch_id", e.target.value)}
            >
              <option value="">Select branch</option>
              {branches.map((b) => (
                <option key={b.id} value={String(b.id)}>{b.name}</option>
              ))}
            </Select>
          </div>
        ) : (
          <p className="text-xs text-gray-500">The counter is added to your branch.</p>
        )}

        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={form.is_active}
            disabled={Boolean(inUse)}
            onChange={(e) => set("is_active", e.target.checked)}
          />
          <span>Active (shown in the POS)</span>
        </label>
        {inUse && (
          <p className="text-xs text-amber-700">
            Open now by {initialData.open_shift.opened_by}. Close its shift before switching it off or moving it.
          </p>
        )}

        <div>
          <label className="block mb-1">Display Order</label>
          <input
            name="display_order"
            type="number"
            className="input"
            value={form.display_order}
            onChange={(e) => set("display_order", parseInt(e.target.value) || 1)}
          />
        </div>
      </div>
    </div>
  );
}
