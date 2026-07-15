import { useEffect, useState } from "react";

interface CustomerFormProps {
  mode?: "create" | "edit";
  formType?: "customer" | "supplier";
  initialData?: any;
  setFormData?: (data: any) => void;
  onStatusChange?: (status: string) => void;
}

export default function CustomerForm({
  mode,
  formType = "customer",
  initialData,
  setFormData,
  onStatusChange,
}: CustomerFormProps) {
  const isSupplierForm = formType === "supplier";

  const [formData, setForm] = useState({
    ledger_name: "",
    ledger_code: "",
    ledger_local_name: "",
    account_group: isSupplierForm ? "SUNDRY CREDITORS" : "SUNDRY DEBTORS",
    maintain_billwise: false,
    is_vendor: false,
    is_customer: false,
    opening_type: "Credit",
    opening_balance: 0,
    phone_number: "",
    pricelist: "",
    sub_ledger: false,
    address: "",
    local_address: "",
    trn: "",
    zipcode: "",
    phone: "",
    mobile: "",
    email: "",
    country: "",
    state: "",
    status: "Active",
  });

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >,
  ) => {
    const { name, value, type } = e.target;
    setForm({
      ...formData,
      [name]:
        type === "checkbox" ? (e.target as HTMLInputElement).checked : value,
    });
  };

  useEffect(() => {
    setFormData?.(formData);
  }, [formData, setFormData]);

  useEffect(() => {
    if (mode === "edit" && initialData) {
      setForm((prev) => ({
        ...prev,
        ledger_name: initialData.ledger_name ?? "",
        ledger_code: initialData.ledger_code ?? "",
        ledger_local_name: initialData.ledger_local_name ?? "",
        account_group:
          initialData.account_group ??
          (isSupplierForm ? "SUNDRY CREDITORS" : "SUNDRY DEBTORS"),
        maintain_billwise: initialData.maintain_billwise ?? false,
        is_vendor: initialData.is_vendor ?? initialData.is_customer ?? false,
        is_customer: initialData.is_customer ?? initialData.is_vendor ?? false,
        opening_type: initialData.opening_type ?? "Credit",
        opening_balance: initialData.opening_balance ?? 0,
        phone_number: initialData.phone_number ?? "",
        pricelist: initialData.pricelist ?? "",
        sub_ledger: initialData.sub_ledger ?? false,
        address: initialData.address ?? "",
        local_address: initialData.local_address ?? "",
        trn: initialData.trn ?? "",
        zipcode: initialData.zipcode ?? "",
        phone: initialData.phone ?? "",
        mobile: initialData.mobile ?? "",
        email: initialData.email ?? "",
        country: initialData.country ?? "",
        state: initialData.state ?? "",
        status: initialData.status ?? "Active",
      }));
    }
  }, [mode, initialData]);

  return (
    <div className="space-y-4 text-sm">
      {/* 🔹 BASIC INFO */}
      <div className="space-y-3">
        <div>
          <label className="label">Ledger Name</label>
          <input
            className="input"
            name="ledger_name"
            value={formData.ledger_name}
            onChange={handleChange}
            placeholder="Ledger Name"
          />
        </div>

        <div>
          <label className="label">Ledger Code</label>
          <input
            className="input"
            name="ledger_code"
            value={formData.ledger_code}
            onChange={handleChange}
            placeholder="Ledger Code"
          />
        </div>

        <div>
          <label className="label">Ledger Local Name</label>
          <input
            className="input"
            name="ledger_local_name"
            value={formData.ledger_local_name}
            onChange={handleChange}
            placeholder="Ledger Local Name"
          />
        </div>

        <div>
          <label className="label">Account Group</label>
          <select
            className="input"
            name="account_group"
            value={formData.account_group}
            onChange={handleChange}
          >
            {isSupplierForm ? (
              <option value="SUNDRY CREDITORS">SUNDRY CREDITORS</option>
            ) : (
              <option value="SUNDRY DEBTORS">SUNDRY DEBTORS</option>
            )}
          </select>
        </div>
      </div>

      {/* 🔹 CHECKBOX */}
      <div className="space-y-2">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            name="maintain_billwise"
            checked={formData.maintain_billwise}
            onChange={handleChange}
          />
          Maintain BillWise Details
        </label>

        {/* ✅ SWITCHES BASED ON formType */}
        {isSupplierForm ? (
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              name="is_customer"
              checked={formData.is_customer}
              onChange={handleChange}
            />
            This supplier is also a customer
          </label>
        ) : (
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              name="is_vendor"
              checked={formData.is_vendor}
              onChange={handleChange}
            />
            This customer is also a supplier
          </label>
        )}
      </div>

      {/* 🔹 OPENING BALANCE */}
      <div className="space-y-2">
        <label className="label">Opening Balance</label>

        <div className="flex gap-2">
          <select
            className="input flex-1 w-[120px]"
            name="opening_type"
            value={formData.opening_type}
            onChange={handleChange}
          >
            <option value="Credit">Credit</option>
            <option value="Debit">Debit</option>
          </select>

          <input
            className="input flex-1"
            type="number"
            name="opening_balance"
            value={formData.opening_balance}
            onChange={handleChange}
            placeholder="Opening Balance"
          />
        </div>
      </div>

      {/* 🔹 CONTACT */}
      <div className="space-y-3">
        <div>
          <label className="label">Phone Number</label>
          <input
            className="input"
            name="phone_number"
            value={formData.phone_number}
            onChange={handleChange}
            placeholder="Phone Number"
          />
        </div>

        <div>
          <label className="label">Pricelist</label>
          <select
            className="input"
            name="pricelist"
            value={formData.pricelist}
            onChange={handleChange}
          >
            <option>Select Pricelist</option>
          </select>
        </div>

        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            name="sub_ledger"
            checked={formData.sub_ledger}
            onChange={handleChange}
          />
          Sub Ledger
        </label>
      </div>

      {/* 🔹 TABS */}
      <div className="flex gap-2 pt-2">
        <button className="btn-blue text-xs">ADD/VIEW ADDRESS</button>
        <button className="btn-outline text-xs">ADDITIONAL INFO</button>
      </div>

      {/* 🔹 ADDRESS */}
      <div className="space-y-3">
        <div>
          <label className="label">Address</label>
          <textarea
            className="input"
            name="address"
            value={formData.address}
            onChange={handleChange}
            placeholder="Address"
          />
        </div>

        <div>
          <label className="label">Local Address</label>
          <textarea
            className="input"
            name="local_address"
            value={formData.local_address}
            onChange={handleChange}
            placeholder="Local Address"
          />
        </div>

        <div>
          <label className="label">TRN / VAT No</label>
          <input
            className="input"
            name="trn"
            value={formData.trn}
            onChange={handleChange}
            placeholder="TRN / VAT No"
          />
        </div>

        <div>
          <label className="label">ZipCode</label>
          <input
            className="input"
            name="zipcode"
            value={formData.zipcode}
            onChange={handleChange}
            placeholder="ZipCode"
          />
        </div>

        <div>
          <label className="label">Phone</label>
          <input
            className="input"
            name="phone"
            value={formData.phone}
            onChange={handleChange}
            placeholder="Phone"
          />
        </div>

        <div>
          <label className="label">Mobile</label>
          <input
            className="input"
            name="mobile"
            value={formData.mobile}
            onChange={handleChange}
            placeholder="Mobile"
          />
        </div>

        <div>
          <label className="label">Email</label>
          <input
            className="input"
            name="email"
            value={formData.email}
            onChange={handleChange}
            placeholder="Email"
          />
        </div>

        <div>
          <label className="label">Country</label>
          <select
            className="input"
            name="country"
            value={formData.country}
            onChange={handleChange}
          >
            <option>Select Country</option>
          </select>
        </div>

        <div>
          <label className="label">State</label>
          <select
            className="input"
            name="state"
            value={formData.state}
            onChange={handleChange}
          >
            <option>Select State</option>
          </select>
        </div>

        {mode === "edit" && (
          <div className="border-t pt-4">
            {formData.status === "Active" ? (
              <button
                type="button"
                className="w-full rounded-lg bg-red-600 py-2 text-white"
                onClick={() => onStatusChange?.("Suspended")}
              >
                {isSupplierForm ? "Suspend Supplier" : "Suspend Customer"}
              </button>
            ) : (
              <button
                type="button"
                className="w-full rounded-lg bg-green-600 py-2 text-white"
                onClick={() => onStatusChange?.("Active")}
              >
                {isSupplierForm ? "Activate Supplier" : "Activate Customer"}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
