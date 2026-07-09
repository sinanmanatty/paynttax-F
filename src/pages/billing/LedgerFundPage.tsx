// pages/billing/LedgerFundPage.tsx
// NO MOCK DATA — shows only real backend data, empty tables if API fails

import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";

import NormalTable from "../../components/Billing/NormalTable";
import RightDrawer from "../../components/common/RightDrawer";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";

import { customerLedgerColumns } from "../../components/columns/customerLedgerColumns";
import { supplierLedgerColumns } from "../../components/columns/supplierLedgerColumns";

import LedgerForm from "../../components/pages/Ledger/ReceiptForm";

import { useTableFilter } from "../../components/hooks/useTableFilter";
import {
  getCustomerLedgerFund,
  getSupplierLedgerFund,
  transformCustomerLedgers,
  transformSupplierLedgers,
  type CustomerLedger,
  type SupplierLedger,
} from "../../services/billing/Ledgerservice ";

export default function LedgerFundPage() {
  const navigate = useNavigate();

  // ════════════════════════════════════════════════════════════════════════════
  // STATE
  // ════════════════════════════════════════════════════════════════════════════

  const [openDrawer, setOpenDrawer] = useState(false);
  const [formType, setFormType] = useState<"customer" | "supplier">("customer");
  const [selectedRow, setSelectedRow] = useState<any>(null);

  const [customerLedgers, setCustomerLedgers] = useState<CustomerLedger[]>([]);
  const [supplierLedgers, setSupplierLedgers] = useState<SupplierLedger[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [refreshTrigger, setRefreshTrigger] = useState(0);

  // ════════════════════════════════════════════════════════════════════════════
  // FETCH DATA FROM API — NO MOCK FALLBACK
  // ════════════════════════════════════════════════════════════════════════════

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      setError(null);

      try {
        // Fetch customer ledger fund data
        const customerRes = await getCustomerLedgerFund();

        if (
          customerRes.data.success &&
          Array.isArray(customerRes.data.data)
        ) {
          setCustomerLedgers(
            transformCustomerLedgers(customerRes.data.data)
          );
        } else {
          setCustomerLedgers([]); // empty, no mock
        }

        // Fetch supplier ledger fund data
        const supplierRes = await getSupplierLedgerFund();

        if (
          supplierRes.data.success &&
          Array.isArray(supplierRes.data.data)
        ) {
          setSupplierLedgers(
            transformSupplierLedgers(supplierRes.data.data)
          );
        } else {
          setSupplierLedgers([]); // empty, no mock
        }
      } catch (err: any) {
        const detail = err.response?.data?.detail;
        const errorMsg =
          typeof detail === "string"
            ? detail
            : Array.isArray(detail)
              ? detail.map((d: any) => d?.msg ?? "").join(", ")
              : err.message || "Failed to load ledger data";

        setError(errorMsg);
        setCustomerLedgers([]);
        setSupplierLedgers([]);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [refreshTrigger]);

  // ════════════════════════════════════════════════════════════════════════════
  // FILTER
  // ════════════════════════════════════════════════════════════════════════════

  const {
    filteredData: customerFilteredData,
    applyFilter: applyCustomerFilter,
  } = useTableFilter(customerLedgers);

  const {
    filteredData: supplierFilteredData,
    applyFilter: applySupplierFilter,
  } = useTableFilter(supplierLedgers);

  const customerFilterColumns = customerLedgerColumns.map((col) => ({
    key: col.key as string,
    label: col.label,
  }));

  const supplierFilterColumns = supplierLedgerColumns.map((col) => ({
    key: col.key as string,
    label: col.label,
  }));

  // ════════════════════════════════════════════════════════════════════════════
  // HANDLERS
  // ════════════════════════════════════════════════════════════════════════════

  const handleCustomerAction = (type: string, row: any) => {
    if (type === "receipt") {
      setFormType("customer");
      setSelectedRow(row);
      setOpenDrawer(true);
    }

    if (type === "transaction") {
      navigate("/billing/ledger/transactions/customer", {
        state: {
          label: "Customer Transactions",
          customerId: row.id,
          customerName: row.name,
        },
      });
    }

    if (type === "report") {
      navigate("/billing/ledger/report/customer", {
        state: {
          customerId: row.id,
          customerName: row.name,
        },
      });
    }

    if (type === "voucher") {
      navigate("/billing/ledger/voucher/customer", {
        state: {
          label: "Customer Voucher",
          customerId: row.id,
          customerName: row.name,
        },
      });
    }
  };

  const handleSupplierAction = (type: string, row: any) => {
    if (type === "payment") {
      setFormType("supplier");
      setSelectedRow(row);
      setOpenDrawer(true);
    }

    if (type === "transaction") {
      navigate("/billing/ledger/transactions/supplier", {
        state: {
          label: "Supplier Transactions",
          supplierId: row.id,
          supplierName: row.name,
        },
      });
    }

    if (type === "report") {
      navigate("/billing/ledger/report/supplier", {
        state: {
          supplierId: row.id,
          supplierName: row.name,
        },
      });
    }

    if (type === "voucher") {
      navigate("/billing/ledger/voucher/supplier", {
        state: {
          label: "Supplier Voucher",
          supplierId: row.id,
          supplierName: row.name,
        },
      });
    }
  };

  const handleFormSuccess = () => {
    setOpenDrawer(false);
    setSelectedRow(null);
    setRefreshTrigger((prev) => prev + 1);
  };

  // ════════════════════════════════════════════════════════════════════════════
  // RENDER
  // ════════════════════════════════════════════════════════════════════════════

  return (
    <Layout>
      <div className="space-y-2">
        <Breadcrumb type="ledger_fund" />
        <ModuleTabs type="billing" />

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
            <p className="text-sm text-red-700">⚠ {error}</p>
            <button
              onClick={() => setRefreshTrigger((prev) => prev + 1)}
              className="text-sm text-red-600 hover:text-red-800 underline mt-2"
            >
              Retry
            </button>
          </div>
        )}

        <div className="bg-white pb-4 rounded-xl shadow">
          {/* ═══════════════════════════════════════════════════════════════════ */}
          {/* SALES - CUSTOMER LEDGER */}
          {/* ═══════════════════════════════════════════════════════════════════ */}
          <div>
            <h2 className="text-lg px-4 pt-2 font-semibold">
              Sales - Customer Ledger
            </h2>

            <SearchAndNavigateRow
              columns={customerFilterColumns}
              onFilter={(filters) => applyCustomerFilter(filters)}
            />

            <div className="mt-3 px-4">
              {!loading && customerFilteredData.length === 0 ? (
                <div className="py-10 text-center text-gray-400 text-sm border border-dashed border-gray-200 rounded-lg">
                  No customer ledger data found
                </div>
              ) : (
                <NormalTable
                  columns={customerLedgerColumns}
                  data={customerFilteredData}
                  showActions
                  pagination={true}
                  loading={loading}
                  actions={{
                    receipt: true,
                    transaction: true,
                    report: true,
                    voucher: true,
                  }}
                  showTotal
                  totalKeys={["totalSale", "received", "balance"]}
                  onActionClick={(type, row) =>
                    handleCustomerAction(type, row)
                  }
                />
              )}
            </div>
          </div>

          {/* ═══════════════════════════════════════════════════════════════════ */}
          {/* PURCHASE - SUPPLIER LEDGER */}
          {/* ═══════════════════════════════════════════════════════════════════ */}
          <div className="border-t border-gray-200 mt-4">
            <h2 className="text-lg px-4 pt-2 font-semibold">
              Purchase - Supplier Ledger
            </h2>

            <SearchAndNavigateRow
              columns={supplierFilterColumns}
              onFilter={(filters) => applySupplierFilter(filters)}
            />

            <div className="mt-3 px-4">
              {!loading && supplierFilteredData.length === 0 ? (
                <div className="py-10 text-center text-gray-400 text-sm border border-dashed border-gray-200 rounded-lg">
                  No supplier ledger data found
                </div>
              ) : (
                <NormalTable
                  columns={supplierLedgerColumns}
                  data={supplierFilteredData}
                  showActions
                  pagination={true}
                  loading={loading}
                  actions={{
                    payment: true,
                    transaction: true,
                    report: true,
                    voucher: true,
                  }}
                  showTotal
                  totalKeys={["totalPurchase", "paid", "balance"]}
                  onActionClick={(type, row) =>
                    handleSupplierAction(type, row)
                  }
                />
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ════════════════════════════════════════════════════════════════════════ */}
      {/* RECEIPT / PAYMENT DRAWER */}
      {/* ════════════════════════════════════════════════════════════════════════ */}
      <RightDrawer
        open={openDrawer}
        onClose={() => {
          setOpenDrawer(false);
          setSelectedRow(null);
        }}
        title={formType === "customer" ? "Receipt" : "Payment"}
        showFooter={false}
      >
        <LedgerForm
          type={formType}
          data={selectedRow}
          onSuccess={handleFormSuccess}
        />
      </RightDrawer>
    </Layout>
  );
}