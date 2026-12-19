import { useState } from "react";
import { openingBalanceDatePayload } from "../../utils/timezoneFormat";
import RightDrawer from "../common/RightDrawer";
import CustomerForm from "../creation/CustomerForm";
import { createSupplier } from "../../services/creations/supplierService";
import type { SupplierOption } from "./useSuppliers";

type Props = {
  open: boolean;
  onClose: () => void;
  /** Called with the newly created supplier so parent can auto-select it */
  onCreated: (supplier: SupplierOption) => void;
};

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

export default function SupplierCreationDrawer({ open, onClose, onCreated }: Props) {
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
    setSaving(true);
    try {
      const payload = {
        ledger_name: formData?.ledger_name || "",
        ledger_code: formData?.ledger_code || "",
        ledger_local_name: formData?.ledger_local_name || "",
        account_group: formData?.account_group || "SUNDRY CREDITORS",
        maintain_billwise: formData?.maintain_billwise || false,
        is_customer: formData?.is_customer || false,
        is_vendor: true,
        opening_type: formData?.opening_type || "Credit",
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
        opening_pending_invoices: formData?.maintain_billwise
          ? buildPendingInvoices(formData?.opening_pending_invoices)
          : [],
        status: formData?.status || "Active",
      };

      const res = await createSupplier(payload);
      const newId = res?.data?.data?.id;

      handleClose();

      if (newId) {
        onCreated({
          id: newId,
          name: payload.ledger_name,
          phone: payload.phone || payload.mobile,
        });
      }
    } catch (err: any) {
      alert(err?.response?.data?.detail || "Failed to create supplier");
    } finally {
      setSaving(false);
    }
  };

  return (
    <RightDrawer
      open={open}
      onClose={handleClose}
      title="Create Supplier"
      submitLabel={saving ? "CREATING..." : "CREATE"}
      onSubmit={handleSubmit}
    >
      <CustomerForm
        key={formKey}
        formType="supplier"
        mode="create"
        initialData={null}
        setFormData={setFormData}
        onStatusChange={() => {}}
      />
    </RightDrawer>
  );
}
