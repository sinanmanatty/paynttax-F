import { useState } from "react";

import BillingField from "./BillingField";
import CustomerCreationDrawer from "./CustomerCreationDrawer";
import CustomerSelect from "./CustomerSelect";
import { inputCls } from "./billingStyles";
import { useCustomers } from "./useCustomers";
import { usePrintCompanyProfile } from "../../utils/printCompanyProfile";
import { taxRegistrationLabel, taxRegistrationPlaceholder } from "../../utils/taxLabels";

type Props = {
  formState: Record<string, any>;
  onFormChange: (key: string, value: any) => void;
  /** The "advanced" section of the page header; nothing shows while it is closed. */
  open: boolean;
  /** Shows the customer's tax registration number as an editable field. */
  showTaxNumber?: boolean;
  /** Read-only reference to the document this one came from. */
  reference?: { label: string; value: string; placeholder: string };
};

function TaxNumberField({ formState, onFormChange }: Pick<Props, "formState" | "onFormChange">) {
  // The current company profile is right here: this is a new, unsaved document.
  const companyTaxProfile = usePrintCompanyProfile();
  return (
    <BillingField label={taxRegistrationLabel(companyTaxProfile.country)}>
      <input
        value={formState.trn_no || ""}
        onChange={(e) => onFormChange("trn_no", e.target.value)}
        placeholder={taxRegistrationPlaceholder(companyTaxProfile.country)}
        className={inputCls}
      />
    </BillingField>
  );
}

/**
 * Customer, phone and optional tax number / source reference on the sales
 * documents that need a real customer (quotation, sales order, delivery note,
 * proforma invoice). Cash Sale is not offered because those documents refuse it.
 */
export default function SalesDocumentCustomerFields({
  formState,
  onFormChange,
  open,
  showTaxNumber = false,
  reference,
}: Props) {
  const { customers, reloadCustomers } = useCustomers();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const fillCustomer = (id: string, found?: { name?: string; trn?: string; phone?: string; email?: string }) => {
    onFormChange("customer_id", id);
    onFormChange("customer_name", found?.name || "");
    onFormChange("trn_no", found?.trn || "");
    onFormChange("phone", found?.phone || "");
    onFormChange("email", found?.email || "");
  };

  return (
    <>
      {open && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-gray-500">Customer *</label>
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="flex items-center gap-1 text-[#0146AD] text-xs font-medium hover:opacity-80 transition-opacity"
              >
                <span className="text-base leading-none">+</span> New Customer
              </button>
            </div>
            <CustomerSelect
              allowCashSale={false}
              customers={customers}
              value={formState.customer_id || ""}
              displayValue={formState.customer_name || ""}
              onChange={(c) => fillCustomer(String(c.id), customers.find((x) => String(x.id) === String(c.id)))}
              onClear={() => fillCustomer("")}
            />
          </div>

          <BillingField label="Phone">
            <input
              value={formState.phone || ""}
              onChange={(e) => onFormChange("phone", e.target.value)}
              placeholder="Phone Number"
              className={inputCls}
            />
          </BillingField>

          {showTaxNumber && <TaxNumberField formState={formState} onFormChange={onFormChange} />}

          {reference && (
            <BillingField label={reference.label}>
              <input
                readOnly
                value={reference.value}
                placeholder={reference.placeholder}
                className={`${inputCls} bg-gray-50 text-gray-500 cursor-not-allowed`}
              />
            </BillingField>
          )}
        </div>
      )}

      <CustomerCreationDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onCreated={(c) => {
          reloadCustomers();
          onFormChange("customer_id", String(c.id));
          onFormChange("customer_name", c.name);
          onFormChange("trn_no", c.trn);
          onFormChange("phone", c.phone);
          onFormChange("email", c.email);
        }}
      />
    </>
  );
}
