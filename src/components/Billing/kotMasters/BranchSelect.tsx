import { useEffect, useState } from "react";
import { getAllBranches } from "../../../services/creations/branchService";
import { getResponseList } from "../../../utils/apiResponse";
import Select from "../../common/Select";

interface BranchSelectProps {
  value: string;
  onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  emptyLabel: string;
  hint?: string;
}

// Branch picker for KOT masters (tables, kitchens). An empty value means "not tied to a branch".
export default function BranchSelect({ value, onChange, emptyLabel, hint }: BranchSelectProps) {
  const [branches, setBranches] = useState<any[]>([]);

  useEffect(() => {
    getAllBranches()
      .then((res) => setBranches(getResponseList(res)))
      .catch(() => setBranches([]));
  }, []);

  return (
    <div>
      <label className="label">Branch</label>
      <Select name="branch_id" className="input" value={value} onChange={onChange}>
        <option value="">{emptyLabel}</option>
        {branches.map((b) => (
          <option key={b.id} value={b.id}>
            {b.name ?? b.branch_name}
          </option>
        ))}
      </Select>
      {hint ? <p className="mt-1 text-xs text-gray-500">{hint}</p> : null}
    </div>
  );
}
