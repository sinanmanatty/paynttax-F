import CreationListPage from "../../components/creation/CreationListPage";
import CustomerForm from "../../components/creation/CustomerForm";
import { supplierColumns } from "../../components/creation/supplierColumns";
import {
  getAllSuppliers,
  getSupplierSummary,
  createSupplier,
  updateSupplier,
} from "../../services/creations/supplierService";
import { updateCustomer } from "../../services/creations/customerService";
import { useAuthStore } from "../../store/authStore";
import { getResponseObject } from "../../utils/apiResponse";
import type { Supplier } from "../../types/creationTable";
import type { CreationListPageConfig } from "../../components/creation/CreationListPage";

const printColumns = [
  { key: "ledger_name", label: "Supplier Name" },
  { key: "ledger_code", label: "Code" },
  { key: "phone_number", label: "Phone Number" },
  { key: "mobile", label: "Mobile" },
  { key: "email", label: "Email" },
  { key: "address", label: "Address" },
  { key: "opening_balance", label: "Opening Balance" },
  { key: "status", label: "Status" },
];

function buildPendingInvoices(rows: any[] = []) {
  return rows
    .filter(
      (row) =>
        row?.invoice_no ||
        row?.invoice_date ||
        row?.invoice_amount ||
        row?.remarks,
    )
    .map((row) => ({
      invoice_no: row.invoice_no || "",
      invoice_date: row.invoice_date || "",
      invoice_amount: Number(row.invoice_amount || 0),
      remarks: row.remarks || "",
    }));
}

function buildPayload(f: any) {
  return {
    ledger_name: f?.ledger_name || "",
    ledger_code: f?.ledger_code || "",
    ledger_local_name: f?.ledger_local_name || "",
    account_group: f?.account_group || "SUNDRY CREDITORS",
    maintain_billwise: f?.maintain_billwise || false,
    is_customer: f?.is_customer || false,
    is_vendor: f?.is_vendor || false,
    opening_type: f?.opening_type || "Credit",
    opening_balance: Number(f?.opening_balance || 0),
    phone_number: f?.phone_number || "",
    pricelist: f?.pricelist || "",
    sub_ledger: f?.sub_ledger || false,
    address: f?.address || "",
    local_address: f?.local_address || "",
    trn: f?.trn || "",
    zipcode: f?.zipcode || "",
    phone: f?.phone || "",
    mobile: f?.mobile || "",
    email: f?.email || "",
    country: f?.country || "",
    state: f?.state || "",
    opening_pending_invoices: f?.maintain_billwise
      ? buildPendingInvoices(f?.opening_pending_invoices)
      : [],
    status: f?.status || "Active",
  };
}

export default function SupplierPage() {
  const role = useAuthStore((state) => state.role);
  const isAdmin = role === "admin";
  const columns = supplierColumns(isAdmin);

  const config: CreationListPageConfig<Supplier> = {
    breadcrumbType: "supplier",
    entityLabel: "Supplier",
    importEntity: "supplier",
    columns,
    getAll: () => getAllSuppliers({ direct_only: true }),
    create: createSupplier,
    update: updateSupplier,
    FormComponent: CustomerForm,
    formExtraProps: { formType: "supplier" },
    summaryType: "supplier",
    loadSummary: async () => {
      const res = await getSupplierSummary();
      return getResponseObject(res, {
        total_suppliers: 0,
        active_suppliers: 0,
        credit_suppliers: 0,
      });
    },
    printColumns,
    buildPayload,
    customSubmit: async ({ mode, formData, selectedRow, reload, reloadSummary, setError, closeDrawer }) => {
      if (!formData?.ledger_name?.trim()) {
        setError("Supplier Name is required.");
        return;
      }
      if (!formData?.ledger_code?.trim()) {
        setError("Ledger Code is required.");
        return;
      }
      try {
        const payload = buildPayload(formData);
        if (mode === "create") {
          await createSupplier(payload);
        } else {
          if (!selectedRow) return;
          const isCustomerRow =
            "is_vendor" in selectedRow && !("is_customer" in selectedRow);
          if (isCustomerRow) {
            await updateCustomer(selectedRow.id, {
              ...payload,
              is_vendor: payload.is_customer,
            });
          } else {
            await updateSupplier(selectedRow.id, payload);
          }
        }
        reload();
        reloadSummary?.();
        closeDrawer();
      } catch (error: any) {
        setError(error?.response?.data?.detail || "Something went wrong");
      }
    },
    customConfirmStatus: async (row, pendingStatus, reload, reloadSummary) => {
      const isCustomerRow =
        "is_vendor" in row && !("is_customer" in row);
      if (isCustomerRow) {
        await updateCustomer(row.id, { ...row, status: pendingStatus });
      } else {
        await updateSupplier(row.id, { ...row, status: pendingStatus });
      }
      reload();
      reloadSummary?.();
    },
  };

  return <CreationListPage<Supplier> config={config} />;
}
