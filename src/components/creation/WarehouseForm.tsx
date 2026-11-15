export type WarehouseFormData = { name: string; code: string; type?: string | null; address?: string | null; description?: string | null; branch_ids: number[] };

export type WarehouseBranchOption = { id: number; name: string; status: string };

export default function WarehouseForm({ value, onChange, branches, assignmentLocked = false }: {
  value: WarehouseFormData;
  onChange: (value: WarehouseFormData) => void;
  branches: WarehouseBranchOption[];
  assignmentLocked?: boolean;
}) {
  const field = (key: Exclude<keyof WarehouseFormData, "branch_ids">, label: string, required = false) => <label className="block">
    <span className="label">{label}{required && <span className="text-red-500">*</span>}</span>
    <input className="input mt-1" value={value[key] || ""} required={required}
      onChange={(event) => onChange({ ...value, [key]: event.target.value })} />
  </label>;
  return <div className="space-y-4 text-sm">
    {field("name", "Warehouse Name", true)}{field("code", "Warehouse Code", true)}
    {field("type", "Type")}{field("address", "Address")}{field("description", "Description")}
    <fieldset className="border-t border-slate-200 pt-4">
      <legend className="font-medium">Branch Selection</legend>
      <p className="mb-2 text-slate-600">Select branches with access to this warehouse.</p>
      {!branches.length && <p>No branches available.</p>}
      {branches.map((branch) => <label key={branch.id} className="flex items-center gap-2 py-1">
        <input type="checkbox" checked={value.branch_ids.includes(branch.id)}
          disabled={assignmentLocked || branch.status !== "Active"}
          onChange={(event) => onChange({ ...value, branch_ids: event.target.checked
            ? [...value.branch_ids, branch.id]
            : value.branch_ids.filter((id) => id !== branch.id) })} />
        {branch.name}{branch.status !== "Active" ? " (inactive)" : ""}
      </label>)}
      {assignmentLocked && <p className="text-slate-600">Activate this warehouse before changing branch access.</p>}
    </fieldset>
  </div>;
}
