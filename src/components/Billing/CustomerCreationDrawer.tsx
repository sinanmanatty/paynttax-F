import { useState } from "react";
import { openingBalanceDatePayload } from "../../utils/timezoneFormat";
import RightDrawer from "../common/RightDrawer";
import CustomerForm from "../creation/CustomerForm";
import { createCustomer } from "../../services/creations/customerService";
import type { CustomerOption } from "./useCustomers";
import toast from "react-hot-toast";
import { apiErrorMessage } from "../../utils/apiError";
import { isValidOptionalEmail } from "../../utils/emailValidation";

type Props = {
  open: boolean;
  onClose: () => void;
  /** Called with the newly created customer so parent can auto-select it */
  onCreated: (customer: CustomerOption) => void;
};

export default function CustomerCreationDrawer({ open, onClose, onCreated }: Props) {
  const [formData, setFormData] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [formKey, setFormKey] = useState(0);

  const handleClose = () => {
    setFormData(null);
    setFormKey((key) => key + 1);
    onClose();
  };

  const handleSubmit = async () => {
    if (!formData) return;
    if (!isValidOptionalEmail(formData.email)) {
      toast.error("Enter a valid email address.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ledger_name: formData?.ledger_name || "",
        ledger_code: formData?.ledger_code || "",
        ledger_local_name: formData?.ledger_local_name || "",
        account_group: formData?.account_group || "SUNDRY DEBTORS",
        maintain_billwise: formData?.maintain_billwise || false,
        is_customer: true,
        is_vendor: formData?.is_vendor || false,
        opening_type: formData?.opening_type || "Debit",
        opening_balance: Number(formData?.opening_balance || 0),
        opening_balance_date: openingBalanceDatePayload(formData),
        phone_number: formData?.phone_number || "",
        pricelist: formData?.pricelist || "",
        price_list_id: formData?.price_list_id ? Number(formData.price_list_id) : null,
        sub_ledger: formData?.sub_ledger || false,
        address: formData?.address || "",
        local_address: formData?.local_address || "",
        trn: formData?.trn || "",
        zipcode: formData?.zipcode || "",
        phone: formData?.phone || "",
        mobile: formData?.mobile || "",
        email: formData?.email || "",
        country: formData?.country || "",
        state: formData?.state || "",
        status: formData?.status || "Active",
      };

      const res = await createCustomer(payload);
      const newId = res?.data?.id ?? res?.data?.data?.id ?? res?.id;

      handleClose();

      if (newId) {
        onCreated({
          id: newId,
          name: payload.ledger_name,
          trn: payload.trn,
          phone: payload.phone || payload.mobile,
          email: payload.email,
        });
      }
    } catch (err: unknown) {
      toast.error(apiErrorMessage(err, "Failed to create customer"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <RightDrawer
      open={open}
      onClose={handleClose}
      title="Create Customer"
      submitLabel={saving ? "CREATING..." : "CREATE"}
      onSubmit={handleSubmit}
    >
      <CustomerForm
        key={formKey}
        formType="customer"
        mode="create"
        initialData={null}
        setFormData={setFormData}
        onStatusChange={() => {}}
      />
    </RightDrawer>
  );
}
