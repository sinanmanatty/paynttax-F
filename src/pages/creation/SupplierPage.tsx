import CreationListPage from "../../components/creation/CreationListPage";
import { openingBalanceDatePayload } from "../../utils/timezoneFormat";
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
import { apiErrorMessage } from "../../utils/apiError";
import PartyExpandedDetails from "../../components/creation/PartyExpandedDetails";

const printColumns = [
  { key: "ledger_name", label: "Supplier Name" },
  { key: "ledger_code", label: "Code" },
  { key: "phone_number", label: "Phone" },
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
    opening_balance_date: openingBalanceDatePayload(f),
    phone_number: f?.phone_number || "",
    pricelist: f?.pricelist || "",
    price_list_id: f?.price_list_id ? Number(f.price_list_id) : null,
    sub_ledger: f?.sub_ledger || false,
    address: f?.address || "",
    local_address: f?.local_address || "",
    trn: f?.trn || "",
    reverse_charge: !!f?.reverse_charge,
    zipcode: f?.zipcode || "",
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
    summaryFilter: (row, filter) =>
      filter !== "CREDIT" || (!row.is_auto_created && row.opening_type === "Credit"),
    loadSummary: async () => {
      const res = await getSupplierSummary();
      return getResponseObject(res, {
        total_suppliers: 0,
        active_suppliers: 0,
        credit_suppliers: 0,
      });
    },
    printColumns,
    expandable: true,
    renderExpanded: (row) => <PartyExpandedDetails party={row} type="supplier" />,
    buildPayload,
    customSubmit: async ({ mode, formData, selectedRow, reload, reloadSummary, setError, closeDrawer }) => {
      if (
        !formData?.ledger_name?.trim() &&
        !formData?.phone_number?.trim()
      ) {
        setError("Supplier Name or Phone Number is required.");
        return;
      }
      try {
        const payload = buildPayload(formData);
        if (mode === "create") {
          await createSupplier(payload);
        } else {
          if (!selectedRow) return;
          if (selectedRow.is_auto_created && selectedRow.source_customer_id) {
            await updateCustomer(selectedRow.source_customer_id, {
              ...payload,
              is_vendor: payload.is_customer,
            });
          } else {
            await updateSupplier(selectedRow.id, payload);
          }
        }
        await reload();
        await reloadSummary?.();
        closeDrawer();
      } catch (error: unknown) {
        setError(apiErrorMessage(error, "Something went wrong"));
      }
    },
    customConfirmStatus: async (row, pendingStatus, reload, reloadSummary) => {
      if (row.is_auto_created && row.source_customer_id) {
        await updateCustomer(row.source_customer_id, { status: pendingStatus });
      } else {
        await updateSupplier(row.id, { ...row, status: pendingStatus });
      }
      reload();
      reloadSummary?.();
    },
  };

  return <CreationListPage<Supplier> config={config} />;
}
