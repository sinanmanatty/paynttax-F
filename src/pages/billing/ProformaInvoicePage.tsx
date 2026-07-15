import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";

import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import BillingBasicInfoFields from "../../components/Billing/BillingBasicInfoFields";
import BillingForm from "../../components/Billing/FilterForm";
import ProductTable from "../../components/Billing/ProductTable";
import PaymentSection from "../../components/Billing/PaymentSection";
import SummaryCard from "../../components/Billing/SummaryCard";
import TaxModeToggle from "../../components/Billing/TaxModeToggle";
import CreateItemDrawer from "../../components/Billing/CreateItemDrawer";

export default function ProformaInvoicePage() {
  const navigate = useNavigate();
  const type = "proforma_invoice";
  const [taxMode, setTaxMode] = useState<"exclusive" | "inclusive">(
    "exclusive",
  );
  const [itemDrawerOpen, setItemDrawerOpen] = useState(false);
  const [basicOpen, setBasicOpen] = useState(true);
  const [advancedOpen, setAdvancedOpen] = useState(true);
  const [formState, setFormState] = useState<Record<string, any>>({});
  const [proformaDate, setProformaDate] = useState(
    new Date().toISOString().split("T")[0],
  );

  const handleFormChange = (key: string, value: any) =>
    setFormState((prev) => ({ ...prev, [key]: value }));

  return (
    <Layout>
      <div className=" space-y-2">
        <Breadcrumb type={type} />
        <ModuleTabs type="billing" />

        <div className="bg-white rounded-xl shadow">
          <BillingHeaderCard
            type={type}
            basicOpen={basicOpen}
            advancedOpen={advancedOpen}
            onBasicOpenChange={setBasicOpen}
            onAdvancedOpenChange={setAdvancedOpen}
            onPrintClick={() => navigate("/settings/print")}
            showDropdownControls
            basicInfo={
              <BillingBasicInfoFields
                docLabel="Proforma No"
                docNo="-"
                dateLabel="Date"
                dateValue={proformaDate}
                onDateChange={setProformaDate}
                formState={formState}
                onFormChange={handleFormChange}
              />
            }
          />

          <div className="p-4 space-y-4">
            <BillingForm
              type={type}
              formState={formState}
              onFormChange={handleFormChange}
              basicOpen={false}
              advancedOpen={advancedOpen}
            />

            <ProductTable
              type={type}
              onCreateItemClick={() => setItemDrawerOpen(true)}
              toolbarRight={
                <TaxModeToggle
                  value={taxMode}
                  onChange={setTaxMode}
                  exclusiveLabel="VAT Exclusive"
                  inclusiveLabel="VAT Inclusive"
                />
              }
            />

            <div className="grid grid-cols-12 gap-4 border border-gray-200 rounded-xl p-2 bg-[#ebf2fe]">
              {/* LEFT */}
              <div className="col-span-7 space-y-3">
                <PaymentSection />
              </div>

              {/* RIGHT */}
              <div className="col-span-5 flex flex-col justify-end">
                <SummaryCard type={type} />
              </div>
            </div>
          </div>
        </div>
      </div>
      <CreateItemDrawer
        open={itemDrawerOpen}
        onClose={() => setItemDrawerOpen(false)}
      />
    </Layout>
  );
}
