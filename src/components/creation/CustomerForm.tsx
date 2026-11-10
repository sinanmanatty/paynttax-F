import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { PlusCircle, Trash2 } from "lucide-react";
import CountrySelect from "../common/CountrySelect";
import Select from "../common/Select";
import StateField from "../common/StateField";
import { isStateValidForCountry } from "../../utils/countryStates";
import { taxRegistrationLabel, taxRegistrationPlaceholder, stateLabel } from "../../utils/taxLabels";
import { getTenantCountry } from "../../utils/tenant";
import { tenantToday } from "../../utils/timezoneFormat";
import { backdropDismiss } from "../../utils/backdropDismiss";

interface CustomerFormProps {
  mode?: "create" | "edit";
  formType?: "customer" | "supplier";
  initialData?: any;
  setFormData?: (data: any) => void;
  onStatusChange?: (status: string) => void;
}

type PendingInvoiceRow = {
  id: number;
  invoice_no: string;
  invoice_date: string;
  invoice_amount: string;
  remarks: string;
};

const makeInvoiceRow = (): PendingInvoiceRow => ({
  id: Date.now() + Math.floor(Math.random() * 1000),
  invoice_no: "",
  invoice_date: "",
  invoice_amount: "",
  remarks: "",
});

const withInvoiceRowIds = (rows: any[] = []): PendingInvoiceRow[] =>
  rows.map((row, index) => ({
    id: row.id ?? Date.now() + index + Math.floor(Math.random() * 1000),
    invoice_no: row.invoice_no || "",
    invoice_date: row.invoice_date || "",
    invoice_amount:
      row.invoice_amount === undefined || row.invoice_amount === null
        ? ""
        : String(row.invoice_amount),
    remarks: row.remarks || "",
  }));

const emptyForm = (isSupplierForm: boolean) => ({
  ledger_name: "",
  ledger_code: "",
  ledger_local_name: "",
  account_group: isSupplierForm ? "SUNDRY CREDITORS" : "SUNDRY DEBTORS",
  maintain_billwise: false,
  is_vendor: false,
  is_customer: false,
  opening_type: "Credit",
  opening_balance: 0,
  opening_balance_date: tenantToday(),
  phone_number: "",
  pricelist: "",
  sub_ledger: false,
  address: "",
  local_address: "",
  trn: "",
  zipcode: "",
  email: "",
  country: "",
  state: "",
  credit_limit: 0,
  crn_number: "",
  credit_period: 0,
  opening_pending_invoices: [] as PendingInvoiceRow[],
  status: "Active",
});

export default function CustomerForm({
  mode,
  formType = "customer",
  initialData,
  setFormData,
  onStatusChange,
}: CustomerFormProps) {
  const isSupplierForm = formType === "supplier";
  const [activeTab, setActiveTab] = useState<"address" | "additional">("address");
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);
  const [pendingInvoices, setPendingInvoices] = useState<PendingInvoiceRow[]>([
    makeInvoiceRow(),
  ]);
  const [formData, setForm] = useState(() => emptyForm(isSupplierForm));
  // A posted opening balance keeps its date; the date can only change together with the figure (backend rule).
  const openingDateLocked =
    mode === "edit" &&
    !!initialData &&
    Number(initialData.opening_balance || 0) !== 0 &&
    Number(formData.opening_balance || 0) === Number(initialData.opening_balance || 0) &&
    formData.opening_type === (initialData.opening_type ?? "Credit");
  const modalRoot = typeof document === "undefined" ? null : document.body;

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
  ) => {
    const { name, value, type } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? (e.target as HTMLInputElement).checked : value,
    }));
  };

  // Country that drives tax-registration wording and the State list: the
  // record's own country once chosen, else the company's country.
  const regionCountry = formData.country || getTenantCountry();

  // Changing country clears a State that belongs to the previous country.
  const changeCountry = (label: string) =>
    setForm((prev) => ({
      ...prev,
      country: label,
      state: isStateValidForCountry(label || getTenantCountry(), prev.state) ? prev.state : "",
    }));

  useEffect(() => {
    setFormData?.({
      ...formData,
      opening_pending_invoices: formData.maintain_billwise ? pendingInvoices : [],
    });
  }, [formData, pendingInvoices, setFormData]);

  useEffect(() => {
    if (formData.maintain_billwise) return;
    setInvoiceModalOpen(false);
    setPendingInvoices([makeInvoiceRow()]);
  }, [formData.maintain_billwise]);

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
        // Legacy NULL stays blank; a party with no opening balance yet defaults to today for a new one.
        opening_balance_date: Number(initialData.opening_balance || 0) === 0
          ? tenantToday()
          : String(initialData.opening_balance_date ?? "").slice(0, 10),
        phone_number:
          initialData.phone_number ?? initialData.phone ?? initialData.mobile ?? "",
        pricelist: initialData.pricelist ?? "",
        sub_ledger: initialData.sub_ledger ?? false,
        address: initialData.address ?? "",
        local_address: initialData.local_address ?? "",
        trn: initialData.trn ?? "",
        zipcode: initialData.zipcode ?? "",
        email: initialData.email ?? "",
        country: initialData.country ?? "",
        state: initialData.state ?? "",
        credit_limit: initialData.credit_limit ?? 0,
        crn_number: initialData.crn_number ?? "",
        credit_period: initialData.credit_period ?? 0,
        opening_pending_invoices: initialData.opening_pending_invoices ?? [],
        status: initialData.status ?? "Active",
      }));
      setPendingInvoices(
        initialData.opening_pending_invoices?.length
          ? withInvoiceRowIds(initialData.opening_pending_invoices)
          : [makeInvoiceRow()],
      );
    }
  }, [mode, initialData, isSupplierForm]);

  const updatePendingInvoice = (
    rowId: number,
    key: keyof Omit<PendingInvoiceRow, "id">,
    value: string,
  ) => {
    setPendingInvoices((rows) =>
      rows.map((row) => (row.id === rowId ? { ...row, [key]: value } : row)),
    );
  };

  const addPendingInvoiceRow = () => {
    setPendingInvoices((rows) => [...rows, makeInvoiceRow()]);
  };

  const removePendingInvoiceRow = (rowId: number) => {
    setPendingInvoices((rows) =>
      rows.length > 1 ? rows.filter((row) => row.id !== rowId) : [makeInvoiceRow()],
    );
  };

  const fieldGap = "space-y-3";
  const labelClass = "label";
  const inputClass = "input";
  const textareaClass = "input min-h-24 py-2";
  const checkboxClass = "h-4 w-4 rounded border-slate-300 accent-[#0146AD]";
  const checkboxLabelClass = "flex items-center gap-2";
  const tabBase = "rounded-md px-3 py-1 text-xs font-semibold transition";
  const activeTabClass = "bg-[#2d78d4] text-white";
  const inactiveTabClass = "border border-slate-300 bg-white text-slate-600";

  return (
    <div className="space-y-4 text-sm">
      <div className={fieldGap}>
        <div>
          <label className={labelClass}>
            {isSupplierForm ? "Supplier Name" : "Customer Name"}
          </label>
          <input
            className={inputClass}
            name="ledger_name"
            value={formData.ledger_name}
            onChange={handleChange}
            placeholder={isSupplierForm ? "Supplier Name" : "Customer Name"}
          />
        </div>

        <div>
          <label className={labelClass}>Ledger Code</label>
          <input
            className={inputClass}
            name="ledger_code"
            value={formData.ledger_code}
            onChange={handleChange}
            placeholder="Ledger Code"
          />
        </div>

        <div>
          <label className={labelClass}>Phone</label>
          <input
            className={inputClass}
            name="phone_number"
            value={formData.phone_number}
            onChange={handleChange}
            placeholder="Phone"
          />
        </div>

        <div>
          <label className={labelClass}>Ledger Local Name</label>
          <input
            className={inputClass}
            name="ledger_local_name"
            value={formData.ledger_local_name}
            onChange={handleChange}
            placeholder="Ledger Local Name"
          />
        </div>

        <div>
          <label className={labelClass}>Account Group</label>
          <Select
            className={inputClass}
            name="account_group"
            value={formData.account_group}
            onChange={handleChange}
          >
            {isSupplierForm ? (
              <option value="SUNDRY CREDITORS">SUNDRY CREDITORS</option>
            ) : (
              <option value="SUNDRY DEBTORS">SUNDRY DEBTORS</option>
            )}
          </Select>
        </div>
      </div>

      <div className={isSupplierForm ? "space-y-8 pt-1" : "space-y-2"}>
        <label className={checkboxLabelClass}>
          <input
            type="checkbox"
            name="maintain_billwise"
            className={checkboxClass}
            checked={formData.maintain_billwise}
            onChange={handleChange}
          />
          Maintain BillWise Details
        </label>

        {isSupplierForm ? (
          <label className={checkboxLabelClass}>
            <input
              type="checkbox"
              name="is_customer"
              className={checkboxClass}
              checked={formData.is_customer}
              onChange={handleChange}
            />
            This supplier is also a customer
          </label>
        ) : (
          <label className={checkboxLabelClass}>
            <input
              type="checkbox"
              name="is_vendor"
              className={checkboxClass}
              checked={formData.is_vendor}
              onChange={handleChange}
            />
            This customer is also a supplier
          </label>
        )}
      </div>

      <div>
        <label className={labelClass}>Opening Balance</label>
        <div className="flex gap-2">
          <Select
            className={`${inputClass} w-[120px] flex-1`}
            name="opening_type"
            value={formData.opening_type}
            onChange={handleChange}
          >
            <option value="Credit">Credit</option>
            <option value="Debit">Debit</option>
          </Select>

          <input
            className={`${inputClass} flex-1`}
            type="number"
            name="opening_balance"
            value={formData.opening_balance}
            onChange={handleChange}
            placeholder="Opening Balance"
          />

          <input
            className={`${inputClass} flex-1`}
            type="date"
            name="opening_balance_date"
            value={formData.opening_balance_date ?? ""}
            onChange={handleChange}
            max={tenantToday()}
            disabled={openingDateLocked}
            title={openingDateLocked ? "Posted opening balance date can only change together with the amount" : "Opening Balance Date"}
            aria-label="Opening Balance Date"
          />

          {isSupplierForm && formData.maintain_billwise && (
            <button
              type="button"
              onClick={() => setInvoiceModalOpen(true)}
              className="btn-blue min-w-[150px] font-semibold"
            >
              Add Invoice Details
            </button>
          )}
        </div>
      </div>

      <div className={fieldGap}>
        {!isSupplierForm && (
          <div>
            <label className={labelClass}>Pricelist</label>
            <Select
              className={inputClass}
              name="pricelist"
              value={formData.pricelist}
              onChange={handleChange}
            >
              <option>Select Pricelist</option>
            </Select>
          </div>
        )}

        <label className={checkboxLabelClass}>
          <input
            type="checkbox"
            name="sub_ledger"
            className={checkboxClass}
            checked={formData.sub_ledger}
            onChange={handleChange}
          />
          Sub Ledger
        </label>
      </div>

      <div className="flex gap-2 pt-2">
        <button
          type="button"
          onClick={() => setActiveTab("address")}
          className={`${tabBase} ${activeTab === "address" ? activeTabClass : inactiveTabClass}`}
        >
          ADD/VIEW ADDRESS
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("additional")}
          className={`${tabBase} ${activeTab === "additional" ? activeTabClass : inactiveTabClass}`}
        >
          ADDITIONAL INFO
        </button>
      </div>

      {activeTab === "address" ? (
        <div className={fieldGap}>
          <div>
            <label className={labelClass}>Address</label>
            <textarea
              className={textareaClass}
              name="address"
              value={formData.address}
              onChange={handleChange}
              placeholder="Address"
            />
          </div>

          <div>
            <label className={labelClass}>Local Address</label>
            <textarea
              className={textareaClass}
              name="local_address"
              value={formData.local_address}
              onChange={handleChange}
              placeholder="Local Address"
            />
          </div>

          <div>
            <label className={labelClass}>{taxRegistrationLabel(regionCountry)}</label>
            <input
              className={inputClass}
              name="trn"
              value={formData.trn}
              onChange={handleChange}
              placeholder={taxRegistrationPlaceholder(regionCountry)}
            />
          </div>

          <div>
            <label className={labelClass}>ZipCode</label>
            <input
              className={inputClass}
              name="zipcode"
              value={formData.zipcode}
              onChange={handleChange}
              placeholder="ZipCode"
            />
          </div>

          <div>
            <label className={labelClass}>Email</label>
            <input
              className={inputClass}
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="Email"
            />
          </div>

          <div>
            <label className={labelClass}>Country</label>
            <CountrySelect
              isClearable
              value={formData.country}
              onChange={(label) => changeCountry(label)}
            />
          </div>

          <div>
            <label className={labelClass}>{stateLabel(regionCountry)}</label>
            <StateField
              className={inputClass}
              country={regionCountry}
              value={formData.state}
              onChange={(state) => setForm((prev) => ({ ...prev, state }))}
            />
          </div>
        </div>
      ) : (
        <div className={fieldGap}>
          <div>
            <label className={labelClass}>Credit Limit</label>
            <input
              className={inputClass}
              type="number"
              name="credit_limit"
              value={formData.credit_limit}
              onChange={handleChange}
              placeholder="0"
            />
          </div>

          <div>
            <label className={labelClass}>CRN Number</label>
            <input
              className={inputClass}
              name="crn_number"
              value={formData.crn_number}
              onChange={handleChange}
              placeholder="CRN Number"
            />
          </div>

          <div>
            <label className={labelClass}>Credit Period</label>
            <input
              className={inputClass}
              type="number"
              name="credit_period"
              value={formData.credit_period}
              onChange={handleChange}
              placeholder="0"
            />
          </div>

          <div>
            <label className={labelClass}>Country</label>
            <CountrySelect
              isClearable
              value={formData.country}
              onChange={(label) => changeCountry(label)}
            />
          </div>
        </div>
      )}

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

      {invoiceModalOpen && modalRoot &&
        createPortal(
        <div {...backdropDismiss(() => setInvoiceModalOpen(false))} className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 px-4 backdrop-blur-sm">
          <div className="w-full max-w-5xl rounded-lg bg-white p-6 shadow-xl">
            <h3 className="mb-6 text-base font-semibold text-[#001b44]">
              Add Opening Pending Invoice
            </h3>

            <div className="overflow-x-auto rounded-md border border-slate-200">
              <table className="min-w-full text-sm">
                <thead className="bg-slate-100 text-slate-600">
                  <tr>
                    <th className="border-r border-slate-200 px-4 py-3 text-left font-semibold">
                      #
                    </th>
                    <th className="border-r border-slate-200 px-4 py-3 text-left font-semibold">
                      Invoice No. <span className="text-red-500">*</span>
                    </th>
                    <th className="border-r border-slate-200 px-4 py-3 text-left font-semibold">
                      Invoice Date <span className="text-red-500">*</span>
                    </th>
                    <th className="border-r border-slate-200 px-4 py-3 text-left font-semibold">
                      Invoice Amount <span className="text-red-500">*</span>
                    </th>
                    <th className="border-r border-slate-200 px-4 py-3 text-left font-semibold">
                      Remarks
                    </th>
                    <th className="w-14 px-4 py-3" />
                  </tr>
                </thead>

                <tbody>
                  {pendingInvoices.map((row, index) => (
                    <tr key={row.id} className="border-t border-slate-200">
                      <td className="border-r border-slate-200 px-4 py-3 text-slate-700">
                        {index + 1}
                      </td>
                      <td className="border-r border-slate-200 px-4 py-3">
                        <input
                          className="h-9 w-full rounded-md border border-transparent px-2 outline-none placeholder:text-slate-400 focus:border-[#0146AD]"
                          value={row.invoice_no}
                          onChange={(event) =>
                            updatePendingInvoice(row.id, "invoice_no", event.target.value)
                          }
                          placeholder="Enter Invoice No"
                        />
                      </td>
                      <td className="border-r border-slate-200 px-4 py-3">
                        <input
                          type="date"
                          className="h-9 w-full rounded-md border border-transparent px-2 outline-none placeholder:text-slate-400 focus:border-[#0146AD]"
                          value={row.invoice_date}
                          onChange={(event) =>
                            updatePendingInvoice(row.id, "invoice_date", event.target.value)
                          }
                        />
                      </td>
                      <td className="border-r border-slate-200 px-4 py-3">
                        <input
                          type="number"
                          min="0"
                          className="h-9 w-full rounded-md border border-transparent px-2 outline-none placeholder:text-slate-400 focus:border-[#0146AD]"
                          value={row.invoice_amount}
                          onChange={(event) =>
                            updatePendingInvoice(row.id, "invoice_amount", event.target.value)
                          }
                          placeholder="Enter Amount"
                        />
                      </td>
                      <td className="border-r border-slate-200 px-4 py-3">
                        <input
                          className="h-9 w-full rounded-md border border-transparent px-2 outline-none placeholder:text-slate-400 focus:border-[#0146AD]"
                          value={row.remarks}
                          onChange={(event) =>
                            updatePendingInvoice(row.id, "remarks", event.target.value)
                          }
                          placeholder="Enter Remarks"
                        />
                      </td>
                      <td className="px-4 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => removePendingInvoiceRow(row.id)}
                          title="Delete row"
                          aria-label="Delete row"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-red-500 hover:bg-red-50"
                        >
                          <Trash2 size={17} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex items-center justify-between">
              <button
                type="button"
                onClick={addPendingInvoiceRow}
                className="inline-flex items-center gap-2 rounded-md border border-[#0146AD] px-4 py-2 text-sm font-semibold text-[#0146AD] hover:bg-blue-50"
              >
                <PlusCircle size={18} />
                Add New Row
              </button>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setInvoiceModalOpen(false)}
                  className="rounded-md bg-red-600 px-6 py-2 text-sm font-semibold text-white hover:bg-red-700"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => setInvoiceModalOpen(false)}
                  className="rounded-md bg-[#0146AD] px-7 py-2 text-sm font-semibold text-white hover:bg-[#003f98]"
                >
                  OK
                </button>
              </div>
            </div>
          </div>
        </div>,
        modalRoot,
      )}
    </div>
  );
}
