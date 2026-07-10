import { useEffect, useState } from "react";
import Select from "react-select";
import { getParentAccountGroups } from "../../services/creations/accountGroupService";
import { getResponseList } from "../../utils/apiResponse";

interface AccountGroupFormProps {
  mode?: "create" | "edit";
  initialData?: any;
  setFormData?: (data: any) => void;
}

const ACCOUNT_TYPES = [
  { value: "ASSET", label: "ASSET" },
  { value: "LIABILITIES", label: "LIABILITIES" },
  { value: "INCOME", label: "INCOME" },
  { value: "EXPENSE", label: "EXPENSE" },
];

export default function AccountGroupForm({
  mode = "create",
  initialData,
  setFormData,
}: AccountGroupFormProps) {
  const [form, setForm] = useState({
    name: "",
    local_name: "",
    parent: "",
    account_type: "",
    is_default: false,
  });

  const [parentOptions, setParentOptions] = useState<
    { value: string; label: string }[]
  >([]);

  useEffect(() => {
    getParentAccountGroups()
      .then((res) =>
        setParentOptions(
          getResponseList<any>(res).map((g) => ({
            value: g.name,
            label: g.name,
          })),
        ),
      )
      .catch(console.log);
  }, []);

  useEffect(() => {
    if (mode === "edit" && initialData) {
      setForm({
        name: initialData.name ?? "",
        local_name: initialData.local_name ?? "",
        parent: initialData.parent ?? "",
        account_type: initialData.account_type ?? "",
        is_default: initialData.is_default ?? false,
      });
    } else if (mode === "create") {
      setForm({
        name: "",
        local_name: "",
        parent: "",
        account_type: "",
        is_default: false,
      });
    }
  }, [mode, initialData]);

  useEffect(() => {
    setFormData?.(form);
  }, [form, setFormData]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, type, value, checked } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-sm">
        <div>
          <label className="block mb-1">
            Account Group Name <span className="text-red-500">*</span>
          </label>
          <input
            name="name"
            className="input"
            placeholder="Enter group name"
            value={form.name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="block mb-1">Local Account Group Name</label>
          <input
            name="local_name"
            className="input"
            placeholder="Enter local group name"
            value={form.local_name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="block mb-1">
            Account Type <span className="text-red-500">*</span>
          </label>
          <Select
            options={ACCOUNT_TYPES}
            placeholder="Select Account Type"
            isClearable
            value={
              ACCOUNT_TYPES.find((t) => t.value === form.account_type) || null
            }
            onChange={(selected) =>
              setForm((prev) => ({
                ...prev,
                account_type: selected?.value || "",
              }))
            }
          />
        </div>

        <div>
          <label className="block mb-1">Parent Group</label>
          <Select
            options={parentOptions}
            placeholder="Select Parent Group"
            isSearchable
            isClearable
            value={parentOptions.find((o) => o.value === form.parent) || null}
            onChange={(selected) =>
              setForm((prev) => ({ ...prev, parent: selected?.value || "" }))
            }
          />
        </div>

        <div className="flex items-center gap-2 text-xs">
          <input
            type="checkbox"
            name="is_default"
            checked={form.is_default}
            onChange={handleChange}
          />
          Default
        </div>
      </div>
    </div>
  );
}
