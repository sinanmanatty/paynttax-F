import { useEffect, useState } from "react";

interface BankFormProps {
  mode?: "create" | "edit";
  initialData?: any;
  setFormData?: (data: any) => void;
}

export default function BankForm({
  mode = "create",
  initialData,
  setFormData,
}: BankFormProps) {
  const [form, setForm] = useState({
    name: "",
    local_name: "",
    account_number: "",
    account_name: "",
    iban: "",
    swift: "",
    branch_name: "",
    branch_address: "",
    is_primary: false,
    is_default: false,
  });

  useEffect(() => {
    if (mode === "edit" && initialData) {
      setForm({
        name: initialData.name ?? "",
        local_name: initialData.local_name ?? "",
        account_number: initialData.account_number ?? "",
        account_name: initialData.account_name ?? "",
        iban: initialData.iban ?? "",
        swift: initialData.swift ?? "",
        branch_name: initialData.branch_name ?? "",
        branch_address: initialData.branch_address ?? "",
        is_primary: initialData.is_primary ?? false,
        is_default: initialData.is_default ?? false,
      });
    }
  }, [mode, initialData]);

  useEffect(() => {
    setFormData?.(form);
  }, [form, setFormData]);
  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const { name } = e.target;
    const target = e.target as HTMLInputElement;

    if (target.type === "checkbox") {
      setForm((prev) => ({ ...prev, [name]: target.checked }));
    } else {
      setForm((prev) => ({ ...prev, [name]: target.value }));
    }
  };
  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 px-5 overflow-y-auto pb-4 space-y-4 text-sm">
        <div>
          <label className="block mb-1">Bank Name</label>
          <input
            name="name"
            className="input"
            placeholder="Bank Name"
            value={form.name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="block mb-1">Bank Local Name</label>
          <input
            name="local_name"
            className="input"
            placeholder="Bank Local Name"
            value={form.local_name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="block mb-1">Account Number</label>
          <input
            name="account_number"
            className="input"
            placeholder="Account Number"
            value={form.account_number}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="block mb-1">Account Name</label>
          <input
            name="account_name"
            className="input"
            placeholder="Account Name"
            value={form.account_name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="block mb-1">IBAN Code</label>
          <input
            name="iban"
            className="input"
            placeholder="IBAN Code"
            value={form.iban}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="block mb-1">SWIFT Code</label>
          <input
            name="swift"
            className="input"
            placeholder="SWIFT Code"
            value={form.swift}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="block mb-1">Branch Name</label>
          <input
            name="branch_name"
            className="input"
            placeholder="Branch Name"
            value={form.branch_name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="block mb-1">Branch Address</label>
          <textarea
            name="branch_address"
            className="input h-20 resize-none"
            placeholder="Branch Address"
            value={form.branch_address}
            onChange={handleChange}
          />
        </div>

        <div className="space-y-2 pt-2">
          <label className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              name="is_primary"
              checked={form.is_primary}
              onChange={handleChange}
            />
            Set as Primary Account
          </label>
          <label className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              name="is_default"
              checked={form.is_default}
              onChange={handleChange}
            />
            Set as Default in Invoice Print
          </label>
        </div>
      </div>
    </div>
  );
}
