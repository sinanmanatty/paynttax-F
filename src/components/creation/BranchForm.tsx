import { useEffect, useState } from "react";
import CountrySelect from "../common/CountrySelect";
import StateField from "../common/StateField";
import { isStateValidForCountry } from "../../utils/countryStates";
import { validateTaxId } from "../../utils/taxIdValidation";
import { stateLabel, taxRegistrationLabel, taxRegistrationPlaceholder } from "../../utils/taxLabels";
import { getTenantCountry } from "../../utils/tenant";
import Select from "../common/Select";
import { getAllBranches, getWarehouses, getBranchWarehouseAssignments } from "../../services/creations/branchService";
import { getResponseList } from "../../utils/apiResponse";

interface BranchFormProps {
  mode?: "create" | "edit";
  initialData?: any;
  setFormData?: (data: any) => void;
  onStatusChange?: (status: string) => void;
}

export default function BranchForm({
  mode = "create",
  initialData,
  setFormData,
  onStatusChange,
}: BranchFormProps) {
  const [form, setForm] = useState({
    warehouse_id: null as number | null,
    name: "",
    code: "",
    type: "Corporate",
    description: "",
    address: "",
    city: "",
    state: "",
    country: "India",
    zip: "",
    po_box: "",
    trn: "",
    contact_person: "",
    phone: "",
    email: "",
    logo: null as string | null,
    status: "Active",
  });
  const trnCheck = validateTaxId(form.country || getTenantCountry(), form.trn);
  const [warehouses, setWarehouses] = useState<Array<{ id: number; name: string; code: string; status: string; is_default: boolean }>>([]);
  const [warehouseLoading, setWarehouseLoading] = useState(true);
  const [warehouseError, setWarehouseError] = useState("");
  // Which other branches already keep their stock in each warehouse (2026-12-26): a new branch used to take the
  // company's default warehouse on its own, so two branches silently shared one stock.
  const [warehouseUsers, setWarehouseUsers] = useState<Record<number, string[]>>({});

  const loadWarehouseUsers = async (): Promise<Record<number, string[]>> => {
    try {
      const branches = getResponseList<{ id: number; name: string }>(await getAllBranches())
        .filter((branch) => !(mode === "edit" && branch.id === initialData?.id));
      const users: Record<number, string[]> = {};
      await Promise.all(branches.map(async (branch) => {
        const assignment: any = await getBranchWarehouseAssignments(branch.id).catch(() => null);
        for (const warehouseId of assignment?.data?.warehouse_ids ?? []) {
          (users[warehouseId] ||= []).push(branch.name);
        }
      }));
      return users;
    } catch {
      return {};
    }
  };

  useEffect(() => {
    let active = true;
    setWarehouseLoading(true);
    setWarehouseError("");
    Promise.all([getWarehouses(), mode === "edit" && initialData?.id
      ? getBranchWarehouseAssignments(initialData.id) : Promise.resolve(null)])
      .then(([response, assignment]) => {
        if (!active) return;
        const available = getResponseList<typeof warehouses[number]>(response).filter((row) => row.status === "Active");
        setWarehouses(available);
        const assignedDefault = assignment?.data?.default_warehouse_id;
        const assignedFirst = assignment?.data?.warehouse_ids?.[0];
        const preferred = mode === "edit" ? (assignedDefault ?? assignedFirst) : available.find((row) => row.is_default)?.id;
        setForm((previous) => ({ ...previous, warehouse_id: available.some((row) => row.id === preferred) ? preferred : null }));
        return loadWarehouseUsers().then((users) => {
          if (!active) return;
          setWarehouseUsers(users);
          // A new branch takes the default warehouse only while no other branch keeps its stock there.
          if (mode !== "edit" && preferred != null && users[preferred]?.length) {
            setForm((previous) => ({ ...previous, warehouse_id: previous.warehouse_id === preferred ? null : previous.warehouse_id }));
          }
        });
      })
      .catch((error) => { if (active) setWarehouseError(error?.response?.data?.detail || "Unable to load active warehouses."); })
      .finally(() => { if (active) setWarehouseLoading(false); });
    return () => { active = false; };
  }, [mode, initialData?.id]);

  useEffect(() => {
    if (mode === "edit" && initialData) {
      setForm({
        warehouse_id: null,
        name: initialData.name || "",
        code: initialData.code || "",
        type: initialData.type || "Corporate",
        description: initialData.description || "",
        address: initialData.address || "",
        city: initialData.city || "",
        state: initialData.state || "",
        country: initialData.country || "India",
        zip: initialData.zip || "",
        contact_person: initialData.contact_person || "",
        phone: initialData.phone || "",
        email: initialData.email || "",
        status: initialData.status || "Active",
        po_box: initialData.po_box || "",
        trn: initialData.trn || "",
        logo: initialData.logo || null,
      });
    } else {
      setForm({
        warehouse_id: null,
        name: "",
        code: "",
        type: "Corporate",
        description: "",
        address: "",
        city: "",
        state: "",
        country: "India",
        zip: "",
        contact_person: "",
        phone: "",
        email: "",
        status: "Active",
        po_box: "",
        trn: "",
        logo: null,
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
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-sm">
        {/* BRANCH DETAILS */}
        <div>
          <label className="label" htmlFor="branch-warehouse">Active Warehouse<span className="text-red-500">*</span></label>
          <select id="branch-warehouse" className="input" value={form.warehouse_id ?? ""}
            disabled={warehouseLoading || !!warehouseError || (mode === "edit" && initialData?.status !== "Active")}
            onChange={(event) => setForm({ ...form, warehouse_id: event.target.value ? Number(event.target.value) : null })}>
            <option value="">Select an active warehouse</option>
            {warehouses.map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.name} ({warehouse.code})</option>)}
          </select>
          {warehouseLoading && <p role="status">Loading warehouses...</p>}
          {warehouseError && <p role="alert" className="text-red-700">{warehouseError}</p>}
          {!warehouseLoading && !warehouseError && !warehouses.length && <p role="alert" className="text-red-700">Create an active warehouse before saving a branch.</p>}
          {form.warehouse_id != null && (warehouseUsers[form.warehouse_id]?.length ?? 0) > 0 &&
            <p role="status" className="mt-1 text-xs text-amber-700">
              This warehouse already holds the stock of {warehouseUsers[form.warehouse_id].join(", ")}. This branch
              would sell and buy from the same stock. To keep its stock apart, add a new warehouse (Creations,
              Warehouses) with its own store, then choose it here.
            </p>}
        </div>
        <div>
          <p className="font-semibold border-l-2 border-blue-600 pl-2 mb-3">
            Branch Details
          </p>

          <div>
            <label className="label">
              Branch Name<span className="text-red-500">*</span>
            </label>

            <input
              name="name"
              value={form.name}
              className="input"
              placeholder="e.g. Singapore Innovation Center"
              onChange={handleChange}
            />
          </div>

          <div className="flex gap-2 mt-3">
            <div className="w-1/2">
              <label className="label">
                Branch Code<span className="text-red-500">*</span>
              </label>

              <input
                name="code"
                value={form.code}
                className="input"
                placeholder="SIN-001"
                onChange={handleChange}
              />
            </div>

            <div className="w-1/2">
              <label className="label">
                Branch Type<span className="text-red-500">*</span>
              </label>

              <Select
                name="type"
                value={form.type}
                className="input"
                onChange={handleChange}
              >
                <option value="Corporate">Corporate</option>

                <option value="Regional">Regional</option>
              </Select>
            </div>
          </div>

          <div className="mt-3">
            <label className="label">Description</label>

            <textarea
              name="description"
              value={form.description}
              className="input h-20"
              placeholder="Briefly describe the branch purpose..."
              onChange={handleChange}
            />
          </div>
        </div>

        {/* LOCATION DETAILS */}
        <div>
          <p className="font-semibold border-l-2 border-green-600 pl-2 mb-3">
            Location Details
          </p>

          <div>
            <label className="label">
              Address<span className="text-red-500">*</span>
            </label>

            <input
              name="address"
              value={form.address}
              className="input"
              placeholder="Full street address..."
              onChange={handleChange}
            />
          </div>

          <div className="flex gap-2 mt-3">
            <div className="w-1/2">
              <label className="label">
                City<span className="text-red-500">*</span>
              </label>

              <input
                name="city"
                value={form.city}
                className="input"
                placeholder="City name"
                onChange={handleChange}
              />
            </div>

            <div className="w-1/2">
              <label className="label">
                {stateLabel(form.country || getTenantCountry())}<span className="text-red-500">*</span>
              </label>

              <StateField
                country={form.country || getTenantCountry()}
                value={form.state}
                onChange={(state) => setForm({ ...form, state })}
              />
            </div>
          </div>

          <div className="flex gap-2 mt-3">
            <div className="w-1/2">
              <label className="label">
                Country<span className="text-red-500">*</span>
              </label>

              <CountrySelect
                value={form.country}
                onChange={(label) =>
                  setForm({
                    ...form,
                    country: label,
                    state: isStateValidForCountry(label || getTenantCountry(), form.state) ? form.state : "",
                  })
                }
              />
            </div>

            <div className="w-1/2">
              <label className="label">
                Zip Code<span className="text-red-500">*</span>
              </label>

              <input
                name="zip"
                value={form.zip}
                className="input"
                placeholder="12345"
                onChange={handleChange}
              />
            </div>
          </div>
        </div>

        {/* CONTACT DETAILS */}
        <div>
          <p className="font-semibold border-l-2 border-orange-500 pl-2 mb-3">
            Contact Information
          </p>

          <div>
            <label className="label">
              Contact Person Name<span className="text-red-500">*</span>
            </label>

            <input
              name="contact_person"
              value={form.contact_person}
              className="input"
              placeholder="Full name of branch manager"
              onChange={handleChange}
            />
          </div>

          <div className="mt-3">
            <label className="label">
              Phone Number<span className="text-red-500">*</span>
            </label>

            <input
              name="phone"
              value={form.phone}
              className="input"
              placeholder="+91 9876543210"
              onChange={handleChange}
            />
          </div>

          <div className="mt-3">
            <label className="label">
              Email Address<span className="text-red-500">*</span>
            </label>

            <input
              name="email"
              type="email"
              value={form.email}
              className="input"
              placeholder="manager@company.com"
              onChange={handleChange}
            />
          </div>
        </div>
        <div className="flex gap-2 mt-3">
          <div className="w-1/2">
            <label className="label">
              PO Box <span className="text-red-500">*</span>
            </label>

            <input
              name="po_box"
              value={form.po_box}
              className="input"
              placeholder="PO Box Number"
              onChange={handleChange}
            />
          </div>

          <div className="w-1/2">
            <label className="label">
              {taxRegistrationLabel(form.country || getTenantCountry())} <span className="text-red-500">*</span>
            </label>

            <input
              name="trn"
              value={form.trn}
              className="input"
              placeholder={taxRegistrationPlaceholder(form.country || getTenantCountry())}
              onChange={handleChange}
              maxLength={40}
              autoCapitalize="characters"
              aria-invalid={!trnCheck.ok}
            />
            {!trnCheck.ok && <p className="mt-1 text-xs text-red-600">{trnCheck.error}</p>}
          </div>
        </div>
        <div className="mt-3">
          <label className="label">Branch Logo</label>

          <input
            type="file"
            accept="image/*"
            className="input"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) {
                setForm({ ...form, logo: null });
                return;
              }
              const reader = new FileReader();
              reader.onload = () => {
                setForm((prev) => ({ ...prev, logo: String(reader.result || "") }));
              };
              reader.readAsDataURL(file);
            }}
          />
        </div>

        {/* STATUS BUTTONS */}
        {mode === "edit" && (
          <div className="border-t pt-4">
            {form.status === "Active" ? (
              <button
                type="button"
                className="w-full rounded-lg bg-red-600 py-2 text-white"
                onClick={() => onStatusChange?.("Suspended")}
              >
                Suspend Branch
              </button>
            ) : (
              <button
                type="button"
                className="w-full rounded-lg bg-green-600 py-2 text-white"
                onClick={() => onStatusChange?.("Active")}
              >
                Activate Branch
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
