// pages/Billing/LedgerVoucherPage.tsx

import Layout from "../../../components/layout/Layout";

import Breadcrumb from "../../../components/common/Breadcrumb";

import ModuleTabs from "../../../components/common/ModuleTabs";

import NormalTable from "../../../components/Billing/NormalTable";

import BillingHeaderCard from "../../../components/Billing/BillingHeaderCard";

import SearchAndNavigateRow from "../../../components/Billing/SearchAndNavigateRow";

import { useTableFilter } from "../../hooks/useTableFilter";

import { ledgerVoucherColumns } from "../../../components/pages/Ledger/ledgerVoucherColumns";

import {
  getCustomerVouchers,
  getSupplierVouchers,
} from "../../../services/billing/Ledgerservice ";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useLocation, useParams } from "react-router-dom";

export default function LedgerVoucherPage() {
  const { type } = useParams();
  const location = useLocation();
  const state = location.state as
    | { ledgerId?: number; ledgerName?: string; label?: string }
    | null;

  const isCustomer = type === "customer";
  const ledgerId = state?.ledgerId;
  const [voucherData, setVoucherData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  // ✅ TABLE FILTER
  const { filteredData, applyFilter } = useTableFilter(voucherData);

  useEffect(() => {
    const loadVouchers = async () => {
      setLoading(true);

      try {
        const response = isCustomer
          ? await getCustomerVouchers(ledgerId)
          : await getSupplierVouchers(ledgerId);

        const rows = response.data?.data ?? [];
        const scopedRows = ledgerId
          ? rows.filter((row: any) =>
              isCustomer
                ? Number(row.customerId ?? row.customer_id) === Number(ledgerId)
                : Number(row.supplierId ?? row.supplier_id) === Number(ledgerId),
            )
          : rows;

        setVoucherData(scopedRows);
      } catch {
        setVoucherData([]);
        toast.error("Failed to load ledger vouchers");
      } finally {
        setLoading(false);
      }
    };

    void loadVouchers();
  }, [isCustomer, ledgerId]);

  // ✅ FILTER COLUMNS
  const filterColumns = ledgerVoucherColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label,
    }));

  const title = isCustomer ? "Customer Voucher" : "Supplier Voucher";
  const pageTitle = state?.ledgerName ? `${title} - ${state.ledgerName}` : title;

  return (
    <Layout>
      <div className="space-y-2">
        {/* BREADCRUMB */}
        <Breadcrumb
          type="ledger_fund"
          parent={{
            label: "Ledger Fund",
            path: "/billing/ledger",
          }}
          label={pageTitle}
        />

        {/* MODULE TABS */}
        <ModuleTabs type="billing" />

        <div className="bg-white rounded-xl shadow">
          {/* HEADER */}
          <BillingHeaderCard type="ledger_fund" title={pageTitle} />

          <div className="space-y-4">
            {/* SEARCH */}
            <SearchAndNavigateRow
              columns={filterColumns}
              onFilter={applyFilter}
            />

            {/* TABLE */}
            <div className="p-4 pt-0 overflow-x-auto">
              {loading ? (
                <div className="flex min-h-[calc(100vh-335px)] items-center justify-center rounded-lg border border-gray-300 bg-white text-sm text-slate-500">
                  Loading ledger vouchers...
                </div>
              ) : (
                <NormalTable
                  columns={ledgerVoucherColumns}
                  data={filteredData}
                  showTotal
                  totalKeys={["amount"]}
                  actions={{
                    print: true,
                  }}
                />
              )}
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
