import { useState } from "react";
import toast from "react-hot-toast";

import KotActionsColumnFix from "../../../components/Billing/kotMasters/KotActionsColumnFix";
import type { Column } from "../../../components/Billing/NormalTable";
import InfoTooltip from "../../../components/common/InfoTooltip";
import CreationListPage, { type CreationListPageConfig } from "../../../components/creation/CreationListPage";
import {
  createPosChargeType, listPosChargeTypes, updatePosChargeType, type PosChargeType,
} from "../../../services/billing/posOrderService";
import { useAuthStore } from "../../../store/authStore";
import { apiErrorMessage } from "../../../utils/apiError";
import { formatMoney } from "../../../utils/currency";
import { BASIS_TEXT, rateText } from "../orderCharges";
import ChargesActivation from "./ChargesActivation";
import ChargeTypeDrawerForm from "./ChargeTypeDrawerForm";
import { buildChargeTypePayload, CHARGE_MODES, taxText, validateChargeTypeForm, type ChargeTypeForm } from "./chargeTypeForm";

const addedText = (ct: PosChargeType) => {
  if (ct.auto_apply_modes.length === 0) return "-";
  const modes = CHARGE_MODES.filter((m) => ct.auto_apply_modes.includes(m.value)).map((m) => m.label).join(", ");
  if (!ct.auto_apply) return `Suggested on ${modes}`;
  return `By itself on ${modes}${ct.branch_ids.length ? ` (${ct.branch_ids.length} ${ct.branch_ids.length === 1 ? "branch" : "branches"})` : ""}`;
};

/** A charge type with the words of its columns, so that the search, the print and the table show the same. */
const toRow = (ct: PosChargeType) => ({
  ...ct,
  kind_text: ct.kind.charAt(0).toUpperCase() + ct.kind.slice(1),
  amount_text: ct.calculation === "percent" ? `${rateText(ct.percent)} ${BASIS_TEXT[ct.basis]}` : formatMoney(Number(ct.default_amount)),
  tax_text: ct.tax_exempt ? "Exempt" : ct.tax_label ? taxText(ct.tax_label, ct.tax_rate) : "Not set",
  booked_as: ct.accounting_treatment === "liability" ? "Liability" : "Income",
  ledger_text: ct.ledger_name ?? (ct.revenue_ledger_id == null ? "Not set" : "Set"),
  added_text: addedText(ct),
  state_text: !ct.is_active ? "Inactive" : ct.configured ? "Ready" : "Incomplete",
});
type ChargeTypeRow = ReturnType<typeof toRow>;

const STATE_STYLE: Record<string, string> = {
  Ready: "bg-green-50 text-green-700",
  Incomplete: "bg-amber-50 text-amber-700",
  Inactive: "bg-slate-100 text-slate-500",
};

const columns: Column<ChargeTypeRow>[] = [
  { key: "code", label: "CODE" },
  { key: "name", label: "NAME" },
  { key: "kind_text", label: "KIND" },
  { key: "amount_text", label: "AMOUNT" },
  { key: "tax_text", label: "TAX" },
  { key: "booked_as", label: "BOOKED AS" },
  { key: "ledger_text", label: "LEDGER" },
  { key: "added_text", label: "ADDED" },
  {
    key: "state_text",
    label: "STATUS",
    render: (row) => (
      <span
        className={`rounded px-2 py-0.5 font-semibold ${STATE_STYLE[row.state_text]}`}
        title={row.state_text === "Incomplete" ? "Its tax or its ledger is missing" : undefined}
      >
        {row.state_text}
      </span>
    ),
  },
];

const config: CreationListPageConfig<ChargeTypeRow> = {
  breadcrumbType: "charge-type",
  moduleTabsType: "kot",
  entityLabel: "Charge Type",
  columns,
  getAll: listPosChargeTypes,
  create: createPosChargeType,
  update: updatePosChargeType,
  FormComponent: ChargeTypeDrawerForm,
  buildPayload: (form: ChargeTypeForm) => form, // customSubmit saves: a new charge type is checked and sent differently
  customSubmit: async ({ mode, formData, selectedRow, reload, setError, closeDrawer }) => {
    const isNew = mode === "create";
    const problem = validateChargeTypeForm(formData, isNew);
    if (problem) {
      setError(problem);
      return;
    }
    try {
      const payload = buildChargeTypePayload(formData, isNew);
      if (isNew) await createPosChargeType(payload);
      else await updatePosChargeType(selectedRow!.id, payload);
    } catch (e) {
      setError(apiErrorMessage(e, "Could not save charge type"));
      return;
    }
    toast.success("Charge type saved");
    closeDrawer();
    await reload();
  },
};

export default function ChargeTypesPage() {
  const isAdmin = useAuthStore((s) => s.role) === "admin";
  const [types, setTypes] = useState<PosChargeType[] | null>(null);
  return (
    <div className="kot-master-page">
      {isAdmin && <KotActionsColumnFix />}
      <CreationListPage<ChargeTypeRow>
        config={{
          ...config,
          readOnly: !isAdmin,
          processResponse: (list: PosChargeType[] | null) => {
            setTypes(list ?? []);
            return (list ?? []).map(toRow);
          },
          titleExtra: isAdmin ? (
            types && <ChargesActivation types={types} />
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
              View only <InfoTooltip label="Why view only" text="Only the company admin can change charge types." />
            </span>
          ),
        }}
      />
    </div>
  );
}
