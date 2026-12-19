import CreationListPage from "../../components/creation/CreationListPage";
import { openingBalanceDatePayload } from "../../utils/timezoneFormat";
import CustomerForm from "../../components/creation/CustomerForm";
import { customerColumns } from "../../components/creation/customerColumns";
import { updateSupplier } from "../../services/creations/supplierService";
import {
  getAllCustomers,
  getCustomerSummary,
  createCustomer,
  updateCustomer,
} from "../../services/creations/customerService";
import { useAuthStore } from "../../store/authStore";
import { getResponseObject } from "../../utils/apiResponse";
import type { Customer } from "../../types/creationTable";
import type { CreationListPageConfig } from "../../components/creation/CreationListPage";
import { apiErrorMessage } from "../../utils/apiError";
import { isValidOptionalEmail } from "../../utils/emailValidation";
import PartyExpandedDetails from "../../components/creation/PartyExpandedDetails";
import LaundryCustomerHistory from "../laundry/LaundryCustomerHistory";

const printColumns = [
  { key: "ledger_name", label: "Customer Name" },
  { key: "ledger_code", label: "Code" },
  { key: "phone_number", label: "Phone" },
  { key: "email", label: "Email" },
  { key: "address", label: "Address" },
  { key: "opening_balance", label: "Opening Balance" },
  { key: "status", label: "Status" },
];

function blankToNull<T>(value: unknown, convert: (v: unknown) => T): T | null {
  if (value === null || value === undefined || String(value).trim() === "") return null;
  return convert(value);
}

export function buildPayload(f: any) {
  return {
    ledger_name: f?.ledger_name || "",
    ledger_code: f?.ledger_code || "",
    ledger_local_name: f?.ledger_local_name || "",
    account_group: f?.account_group || "SUNDRY DEBTORS",
    maintain_billwise: f?.maintain_billwise || false,
    is_vendor: f?.is_vendor || false,
    opening_type: f?.opening_type || "Credit",
    opening_balance: Number(f?.opening_balance || 0),
    opening_balance_date: openingBalanceDatePayload(f),
    phone_number: f?.phone_number || "",
    pricelist: f?.pricelist || "",
    price_list_id: blankToNull(f?.price_list_id, Number),
    sub_ledger: f?.sub_ledger || false,
    address: f?.address || "",
    local_address: f?.local_address || "",
    trn: f?.trn || "",
    tax_exempt: !!f?.tax_exempt,
    tax_exempt_reason: f?.tax_exempt ? (f?.tax_exempt_reason || "").trim() : "",
    tax_exempt_certificate: f?.tax_exempt ? (f?.tax_exempt_certificate || "").trim() : "",
    zipcode: f?.zipcode || "",
    email: f?.email || "",
    country: f?.country || "",
    state: f?.state || "",
    status: f?.status || "Active",
    // Credit terms (D-02): blank -> null ("not set"); the backend validates the ranges.
    credit_limit: blankToNull(f?.credit_limit, Number),
    credit_period: blankToNull(f?.credit_period, (v) => Math.trunc(Number(v))),
    crn_number: blankToNull(f?.crn_number, (v) => String(v).trim()),
  };
}

export default function CustomerPage() {
  const role = useAuthStore((state) => state.role);
  const isAdmin = role === "admin";
  // LAUNDRY companies also see the customer's Laundry orders in the expanded row.
  const isLaundry = useAuthStore((state) => state.businessCategory) === "LAUNDRY";
  const columns = customerColumns(isAdmin);

  const config: CreationListPageConfig<Customer> = {
    breadcrumbType: "customer",
    entityLabel: "Customer",
    importEntity: "customer",
    columns,
    getAll: () => getAllCustomers({ direct_only: true }),
    create: createCustomer,
    update: updateCustomer,
    FormComponent: CustomerForm,
    formExtraProps: { formType: "customer" },
    summaryType: "customer",
    loadSummary: async () => {
      const res = await getCustomerSummary();
      return getResponseObject(res, {
        total_customers: 0,
        active_customers: 0,
        credit_customers: 0,
      });
    },
    printColumns,
    expandable: true,
    renderExpanded: (row) => (
      <>
        <PartyExpandedDetails party={row} type="customer" />
        {isLaundry ? <LaundryCustomerHistory customerId={Number(row.id)} /> : null}
      </>
    ),
    buildPayload,
    customSubmit: async ({ mode, formData, selectedRow, reload, reloadSummary, setError, closeDrawer }) => {
      if (
        !formData?.ledger_name?.trim() &&
        !formData?.phone_number?.trim()
      ) {
        setError("Customer Name or Phone Number is required.");
        return;
      }
      if (!isValidOptionalEmail(formData?.email)) {
        setError("Enter a valid email address.");
        return;
      }
      try {
        const payload = buildPayload(formData);
        if (mode === "create") {
          await createCustomer(payload);
        } else {
          if (!selectedRow) return;
          const row = selectedRow as Customer;
          if (row.is_auto_created && row.source_supplier_id) {
            await updateSupplier(row.source_supplier_id, {
              ...payload,
              is_customer: payload.is_vendor,
            });
          } else {
            await updateCustomer(row.id, payload);
          }
        }
        await reload();
        await reloadSummary?.();
        closeDrawer();
      } catch (error: unknown) {
        setError(apiErrorMessage(error, "Something went wrong"));
      }
    },
  };

  return <CreationListPage<Customer> config={config} />;
}
