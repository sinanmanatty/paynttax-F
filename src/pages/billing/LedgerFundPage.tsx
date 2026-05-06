import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";

import NormalTable from "../../components/Billing/NormalTable";
import RightDrawer from "../../components/common/RightDrawer";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";

import { useState } from "react";
import { useTableFilter } from "../../components/common/useTableFilter";

import { customerLedgerColumns } from "../../components/columns/customerLedgerColumns";
import { supplierLedgerColumns } from "../../components/columns/supplierLedgerColumns";

import { customerLedgerData } from "../../data/Billing/customerLedgerData";
import { supplierLedgerData } from "../../data/Billing/supplierLedgerData";
import LedgerForm from "../../components/pages/Ledger/ReceiptForm";
import { useNavigate } from "react-router-dom";

export default function LedgerFundPage() {
  const [openDrawer, setOpenDrawer] = useState(false);
  const type = "ledger_fund";
  const navigate = useNavigate();
  const {
    filteredData: customerFilteredData,
    applyFilter: applyCustomerFilter,
  } = useTableFilter(customerLedgerData);

  const {
    filteredData: supplierFilteredData,
    applyFilter: applySupplierFilter,
  } = useTableFilter(supplierLedgerData);

  const customerFilterColumns = customerLedgerColumns.map((col) => ({
    key: col.key as string,
    label: col.label,
  }));

  const supplierFilterColumns = supplierLedgerColumns.map((col) => ({
    key: col.key as string,
    label: col.label,
  }));

  const [formType, setFormType] = useState<"customer" | "supplier">("customer");
  const [selectedRow, setSelectedRow] = useState<any>(null);



  return (
    <Layout>
      <div className="space-y-2">
        <Breadcrumb type={type} />
        <ModuleTabs type="billing" />

        <div className="bg-white rounded-xl shadow">

          <div className=" ">

            {/* CUSTOMER */}
            <div>
              <h2 className="text-lg px-4 pt-2 font-semibold ">
                Sales - Customer Ledger
              </h2>

              <SearchAndNavigateRow
                columns={customerFilterColumns}
                onFilter={applyCustomerFilter}
              />

              <div className="mt-3 px-4">
                <NormalTable
                  columns={customerLedgerColumns}
                  data={customerFilteredData}
                  showActions
                  actions={{ receipt: true, transaction: true, report: true, voucher: true, }}
                  showTotal
                  totalKeys={["totalSale", "received", "balance"]}
                  onActionClick={(type, row) => {
                    if (type === "receipt") {
                      setFormType("customer");
                      setSelectedRow(row);
                      setOpenDrawer(true);
                    }
                    if (type === "transaction") {
                      navigate("/user/billing/ledger/transactions/customer", {
                        state: { label: "Customer Transactions" }
                      });
                    }
                    if (type === "report") {
                      navigate("/user/billing/ledger/report/customer");
                    }
                    if (type === "voucher") {
                      navigate("/user/billing/ledger/voucher/customer", {
                        state: { label: "Customer Voucher" }
                      });
                    }
                  }}
                />
              </div>
            </div>

            {/* SUPPLIER */}
            <div className="border-t border-gray-200 mt-4">
              <h2 className="text-lg px-4 pt-2 font-semibold ">
                Purchase - Supplier Ledger
              </h2>

              <SearchAndNavigateRow
                columns={supplierFilterColumns}
                onFilter={applySupplierFilter}
              />

              <div className="mt-3 px-4">
                <NormalTable
                  columns={supplierLedgerColumns}
                  data={supplierFilteredData}
                  showActions
                  actions={{ payment: true, transaction: true, report: true, voucher: true, }}
                  showTotal
                  totalKeys={["totalPurchase", "paid", "balance"]}
                  onActionClick={(type, row) => {
                    if (type === "payment") {
                      setFormType("supplier");
                      setSelectedRow(row);
                      setOpenDrawer(true);
                    } if (type === "transaction") {
                      navigate(`/user/billing/ledger/transactions/supplier`, {
                        state: { label: "Supplier Transactions" }
                      });
                    }
                    if (type === "report") {
                      navigate("/user/billing/ledger/report/supplier");
                    }
                    if (type === "voucher") {
                      navigate("/user/billing/ledger/voucher/supplier", {
                        state: { label: "Supplier Voucher" }
                      });
                    }
                  }}
                />
              </div>
            </div>

          </div>
        </div>
      </div>

      <RightDrawer
        open={openDrawer}
        onClose={() => setOpenDrawer(false)}
        title={formType === "customer" ? "Receipt" : "Payment"}
        showFooter={false}
      >
        <LedgerForm type={formType} data={selectedRow} />
      </RightDrawer>
    </Layout>
  );
}