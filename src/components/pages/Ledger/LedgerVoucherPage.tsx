// pages/billing/LedgerVoucherPage.tsx — BACKEND ONLY (no mock data)

import { useParams } from "react-router-dom";
import { useState, useEffect } from "react";

import Layout from "../../../components/layout/Layout";
import Breadcrumb from "../../../components/common/Breadcrumb";
import ModuleTabs from "../../../components/common/ModuleTabs";
import NormalTable from "../../../components/Billing/NormalTable";
import BillingHeaderCard from "../../../components/Billing/BillingHeaderCard";
import SearchAndNavigateRow from "../../../components/Billing/SearchAndNavigateRow";

import { useTableFilter } from "../../hooks/useTableFilter";

import {
  getCustomerVouchers,
  getSupplierVouchers,
  getLedgerVouchers,
} from "../../../services/billing/Ledgerservice ";

import { ledgerVoucherColumns } from "./ledgerVoucherColumns";

export default function LedgerVoucherPage() {
  const { type } = useParams();
  const isCustomer = type === "customer";

  const [voucherData, setVoucherData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // ─── FETCH FROM BACKEND ─────────────────────────────────────────────────
  useEffect(() => {
    let cancelled = false;

    const fetchVouchers = async () => {
      setLoading(true);
      setError(null);

      try {
        const response = type
          ? isCustomer
            ? await getCustomerVouchers()
            : await getSupplierVouchers()
          : await getLedgerVouchers();

        if (cancelled) return;

        if (response.data.success) {
          setVoucherData(response.data.data);
        } else {
          setVoucherData([]);
          setError(response.data.detail || "Failed to load vouchers");
        }
      } catch (err: any) {
        if (cancelled) return;
        setVoucherData([]);
        setError(
          err.response?.data?.detail ||
            err.message ||
            "Error loading vouchers"
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchVouchers();
    return () => {
      cancelled = true;
    };
  }, [type, isCustomer]);

  // ─── FILTER ─────────────────────────────────────────────────────────────
  const { filteredData, applyFilter } = useTableFilter(voucherData);

  const filterColumns = ledgerVoucherColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({ key: col.key as string, label: col.label }));

  // ─── RENDER ─────────────────────────────────────────────────────────────
  return (
    <Layout>
      <div className="space-y-2">
        <Breadcrumb
          type="ledger_fund"
          parent={{ label: "Ledger Fund", path: "/billing/ledger" }}
          label="Voucher"
        />

        <ModuleTabs type="billing" />

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
            <p className="text-sm text-red-700">⚠ {error}</p>
          </div>
        )}

        <div className="bg-white rounded-xl shadow">
          <BillingHeaderCard type="ledger_fund" title="Ledger Voucher" />

          <div className="space-y-4">
            <SearchAndNavigateRow
              columns={filterColumns}
              onFilter={applyFilter}
            />

            <div className="p-4 pt-0 overflow-x-auto">
              <NormalTable
                columns={ledgerVoucherColumns}
                data={filteredData}
                pagination
                loading={loading}
                actions={{ print: true }}
              />
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}