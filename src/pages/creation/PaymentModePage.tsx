import CreationListPage, { type CreationListPageConfig } from "../../components/creation/CreationListPage";
import PaymentModeForm from "../../components/creation/PaymentModeForm";
import type { Column } from "../../components/Billing/NormalTable";
import {
  getPaymentModes,
  createPaymentMode,
  updatePaymentMode,
  type PaymentModeMaster,
} from "../../services/creations/paymentModeService";
import { getResponseList } from "../../utils/apiResponse";

const columns: Column<PaymentModeMaster>[] = [
  { key: "name", label: "MODE NAME", sortable: true },
  { key: "mode_type", label: "CHANNEL TYPE", sortable: true },
  {
    key: "bank_name",
    label: "SETTLES TO",
    render: (row) => row.bank_name || row.ledger_name || "-",
  },
  {
    key: "is_active",
    label: "STATUS",
    render: (row) => (
      <span
        className={`inline-block rounded px-2 py-0.5 text-[11px] font-semibold uppercase ${
          row.is_active ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"
        }`}
      >
        {row.is_active ? "Active" : "Inactive"}
      </span>
    ),
  },
];

const config: CreationListPageConfig<PaymentModeMaster> = {
  breadcrumbType: "payment_mode",
  pageTitle: "Payment Modes",
  entityLabel: "Payment Mode",
  columns,
  getAll: getPaymentModes,
  create: createPaymentMode,
  update: updatePaymentMode,
  processResponse: (res) => getResponseList<PaymentModeMaster>(res),
  FormComponent: PaymentModeForm,
  buildPayload: (f) => ({
    name: f?.name || "",
    mode_type: f?.mode_type || "UPI",
    bank_id: f?.bank_id ?? null,
    ledger_id: f?.ledger_id ?? null,
    is_active: f?.is_active ?? true,
  }),
  validate: (f) => {
    const clean = (f?.name || "").trim();
    if (!clean) return "Mode Name is required.";
    if (["CASH", "CREDIT", "BANK", "CHEQUE", "MULTIPLE", "CREDIT_NOTE", "CUSTOMER_CREDIT"].includes(clean.toUpperCase())) {
      return `"${clean}" is a built-in payment mode and cannot be used.`;
    }
    if (!f?.bank_id && !f?.ledger_id) return "Select a target Bank Account or Clearing Ledger.";
    return null;
  },
};

export default function PaymentModePage() {
  return <CreationListPage<PaymentModeMaster> config={config} />;
}
