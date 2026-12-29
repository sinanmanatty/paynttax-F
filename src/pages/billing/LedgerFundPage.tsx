// pages/billing/LedgerFundPage.tsx

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useNavigate } from "react-router-dom";
import { Printer } from "lucide-react";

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
} from "../../services/billing/ledgerService";
import { usePrintModal } from "../../context/PrintModalContext";

export default function LedgerFundPage() {
  const [openDrawer, setOpenDrawer] = useState(false);

  const type = "ledger_fund";

  const navigate = useNavigate();
  const { openPrintForm } = usePrintModal();

  const [formType] = useState<"customer" | "supplier">("customer");

  const [selectedRow] = useState<any>(null);
  const [customerLedgers, setCustomerLedgers] = useState<CustomerLedger[]>([]);
  const [supplierLedgers, setSupplierLedgers] = useState<SupplierLedger[]>([]);
  const [loadingLedgers, setLoadingLedgers] = useState(true);

  const loadLedgerFund = async () => {
    setLoadingLedgers(true);
    try {
      const [customerResponse, supplierResponse] = await Promise.all([
        getCustomerLedgerFund(),
        getSupplierLedgerFund(),
      ]);
      setCustomerLedgers(transformCustomerLedgers(customerResponse.data?.data ?? []));
      setSupplierLedgers(transformSupplierLedgers(supplierResponse.data?.data ?? []));
    } catch {
      setCustomerLedgers([]);
      setSupplierLedgers([]);
      toast.error("Failed to load ledger fund data");
    } finally {
      setLoadingLedgers(false);
    }
  };

  useEffect(() => {
    void loadLedgerFund();
  }, []);

  // ======================================================
  // CUSTOMER FILTER
  // ======================================================

  const {
    filteredData: customerFilteredData,
    applyFilter: applyCustomerFilter,
  } = useTableFilter(customerLedgers);
  // ======================================================
  // SUPPLIER FILTER
  // ======================================================

  const {
    filteredData: supplierFilteredData,
    applyFilter: applySupplierFilter,
  } = useTableFilter(supplierLedgers);

  // ======================================================
  // FILTER COLUMNS
  // ======================================================

  const customerFilterColumns = customerLedgerColumns.map((col) => ({
    key: col.key as string,
    label: col.label,
  }));

  const supplierFilterColumns = supplierLedgerColumns.map((col) => ({
    key: col.key as string,
    label: col.label,
  }));

  // Print a ledger-fund list through the shared pipeline (ReportPrintForm).
  const openLedgerFundPrint = (
    title: string,
    columns: { key: string; label: string }[],
    rows: any[],
  ) => {
    openPrintForm("report", {
      title,
      columns: columns.map((column) => ({
        key: column.key,
        label: column.label,
        align: /total|sale|received|balance|paid|returns|other/i.test(column.key) ? "right" : "left",
        format: /total|sale|received|balance|paid|returns|other/i.test(column.key) ? "currency" : "text",
      })),
      rows,
    });
  };

  return (
    <Layout>
      <div className="space-y-2">
        <Breadcrumb type={type} />

        <ModuleTabs type="billing" />

        <div className="min-w-0 bg-white pb-4 rounded-xl shadow">
          {/* CUSTOMER */}
          <div>
            <div className="flex items-center justify-between px-4 pt-2">
              <h2 className="text-lg font-semibold">Sales - Customer Ledger</h2>
              <button
                type="button"
                onClick={() =>
                  openLedgerFundPrint(
                    "Customer Ledger Fund",
                    customerFilterColumns,
                    customerFilteredData,
                  )
                }
                className="flex h-8 items-center gap-1 rounded-md border border-[#0146AD] bg-white px-3 text-xs font-semibold text-[#0146AD] transition-colors hover:bg-blue-50"
              >
                <Printer size={14} /> Print
              </button>
            </div>

            <SearchAndNavigateRow
              columns={customerFilterColumns}
              onFilter={(filters) => applyCustomerFilter(filters)}
            />

            <div className="mt-3 px-4">
              {loadingLedgers ? (
                <div className="rounded-lg border border-gray-300 bg-white py-10 text-center text-sm text-slate-500">
                  Loading customer ledger fund...
                </div>
              ) : (
                <NormalTable
                  columns={customerLedgerColumns}
                  data={customerFilteredData}
                  showActions
                  pagination={true}
                  fixedLayout
                  actionsWidth="168px"
                  actions={{
                    receipt: true,
                    transaction: true,
                    report: true,
                    voucher: true,
                  }}
                  showTotal
                  totalKeys={["totalSale", "returns", "received", "other", "balance"]}
                  onActionClick={(type, row) => {
                    if (type === "receipt") {
                      navigate("/accounting/receipt", {
                        state: {
                          source: "ledger-fund-receipt",
                          selectedLedger: {
                            customerId: row.id,
                            ledgerName: row.name,
                            amount: row.balance,
                          },
                        },
                      });
                    }

                    if (type === "transaction") {
                      navigate("/billing/ledger/transactions/customer", {
                        state: {
                          label: "Customer Transactions",
                          ledgerId: row.id,
                          ledgerName: row.name,
                        },
                      });
                    }

                    if (type === "report") {
                      navigate("/billing/ledger/report/customer", {
                        state: {
                          ledgerId: row.id,
                          ledgerName: row.name,
                        },
                      });
                    }

                    if (type === "voucher") {
                      navigate("/billing/ledger/voucher/customer", {
                        state: {
                          label: "Customer Voucher",
                          ledgerId: row.id,
                          ledgerName: row.name,
                        },
                      });
                    }
                  }}
                />
              )}
            </div>
          </div>

          {/* SUPPLIER */}
          <div className="border-t border-gray-200 mt-4">
            <div className="flex items-center justify-between px-4 pt-2">
              <h2 className="text-lg font-semibold">Purchase - Supplier Ledger</h2>
              <button
                type="button"
                onClick={() =>
                  openLedgerFundPrint(
                    "Supplier Ledger Fund",
                    supplierFilterColumns,
                    supplierFilteredData,
                  )
                }
                className="flex h-8 items-center gap-1 rounded-md border border-[#0146AD] bg-white px-3 text-xs font-semibold text-[#0146AD] transition-colors hover:bg-blue-50"
              >
                <Printer size={14} /> Print
              </button>
            </div>

            <SearchAndNavigateRow
              columns={supplierFilterColumns}
              onFilter={(filters) => applySupplierFilter(filters)}
            />

            <div className="mt-3 px-4">
              {loadingLedgers ? (
                <div className="rounded-lg border border-gray-300 bg-white py-10 text-center text-sm text-slate-500">
                  Loading supplier ledger fund...
                </div>
              ) : (
                <NormalTable
                  columns={supplierLedgerColumns}
                  data={supplierFilteredData}
                  showActions
                  pagination={true}
                  fixedLayout
                  actionsWidth="168px"
                  actions={{
                    payment: true,
                    transaction: true,
                    report: true,
                    voucher: true,
                  }}
                  showTotal
                  totalKeys={["totalPurchase", "returns", "paid", "other", "balance"]}
                  onActionClick={(type, row) => {
                    if (type === "payment") {
                      navigate("/accounting/payment", {
                        state: {
                          source: "ledger-fund-payment",
                          selectedLedger: {
                            supplierId: row.id,
                            ledgerName: row.name,
                            amount: row.balance,
                          },
                        },
                      });
                    }

                    if (type === "transaction") {
                      navigate("/billing/ledger/transactions/supplier", {
                        state: {
                          label: "Supplier Transactions",
                          ledgerId: row.id,
                          ledgerName: row.name,
                        },
                      });
                    }

                    if (type === "report") {
                      navigate("/billing/ledger/report/supplier", {
                        state: {
                          ledgerId: row.id,
                          ledgerName: row.name,
                        },
                      });
                    }

                    if (type === "voucher") {
                      navigate("/billing/ledger/voucher/supplier", {
                        state: {
                          label: "Supplier Voucher",
                          ledgerId: row.id,
                          ledgerName: row.name,
                        },
                      });
                    }
                  }}
                />
              )}
            </div>
          </div>
        </div>
      </div>

      {/* DRAWER */}
      <RightDrawer
        open={openDrawer}
        onClose={() => setOpenDrawer(false)}
        title={formType === "customer" ? "Receipt" : "Payment"}
        showFooter={false}
      >
        <LedgerForm type={formType} data={selectedRow} onSuccess={loadLedgerFund} />
      </RightDrawer>
    </Layout>
  );
}
