import { useEffect, useState } from "react";

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import CreditSummaryCards from "../../components/Billing/CreditSummaryCards";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import RightDrawer from "../../components/common/RightDrawer";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";

import { useAuthStore } from "../../store/authStore";
import { useTableFilter } from "../../components/hooks/useTableFilter";
import { usePrintModal } from "../../context/PrintModalContext";
import { getResponseList, getResponseObject } from "../../utils/apiResponse";

import type { Supplier } from "../../types/creationTable";

import { supplierColumns } from "../../components/creation/supplierColumns";
import CustomerForm from "../../components/creation/CustomerForm";

import {
  getAllSuppliers,
  getSupplierSummary,
  createSupplier,
  updateSupplier,
} from "../../services/creations/supplierService";
import { updateCustomer } from "../../services/creations/customerService";

export default function SupplierPage() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [summary, setSummary] = useState({
    total_suppliers: 0,
    active_suppliers: 0,
    credit_suppliers: 0,
  });

  const [formData, setFormData] = useState<any>(null);
  const [openDrawer, setOpenDrawer] = useState(false);
  const [openStatusPopup, setOpenStatusPopup] = useState(false);
  const [pendingStatus, setPendingStatus] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [drawerMode, setDrawerMode] = useState<"create" | "edit">("create");
  const [errorPopup, setErrorPopup] = useState(false);
  const [selectedSupplier, setSelectedSupplier] = useState<Supplier | null>(
    null,
  );

  const { openPrintForm } = usePrintModal();
  const { filteredData, applyFilter } = useTableFilter(suppliers);

  const role = useAuthStore((state) => state.role);
  const isAdmin = role === "admin";
  const columns = supplierColumns(isAdmin);

  const filterColumns = columns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  const printColumns = [
    { key: "ledger_name", label: "Supplier Name" },
    { key: "ledger_code", label: "Code" },
    { key: "phone_number", label: "Phone Number" },
    { key: "mobile", label: "Mobile" },
    { key: "email", label: "Email" },
    { key: "address", label: "Address" },
    { key: "opening_balance", label: "Opening Balance" },
    { key: "status", label: "Status" },
  ];

  const loadSuppliers = async () => {
    try {
      const res = await getAllSuppliers({ direct_only: true });
      setSuppliers(getResponseList<Supplier>(res));
    } catch (err) {
      console.log(err);
      setSuppliers([]);
    }
  };

  const loadSummary = async () => {
    try {
      const res = await getSupplierSummary();
      setSummary(
        getResponseObject(res, {
          total_suppliers: 0,
          active_suppliers: 0,
          credit_suppliers: 0,
        }),
      );
    } catch (err) {
      console.log(err);
    }
  };

  const handleCreateSupplier = () => {
    setDrawerMode("create");
    setSelectedSupplier(null);
    setFormData(null);
    setOpenDrawer(true);
  };

  const handleEditSupplier = (supplier: Supplier) => {
    setDrawerMode("edit");
    setSelectedSupplier(supplier);
    setOpenDrawer(true);
  };

  const handlePrintSuppliers = () => {
    openPrintForm("supplier", {
      title: "Suppliers",
      columns: printColumns,
      rows: filteredData,
    });
  };

  const handlePrintSingleSupplier = (supplier: Supplier) => {
    openPrintForm("supplier", {
      title: "Supplier",
      columns: printColumns,
      rows: [supplier],
    });
  };

  const handleSubmit = async () => {
    try {
      const payload = {
        ledger_name: formData?.ledger_name || "",
        ledger_code: formData?.ledger_code || "",
        ledger_local_name: formData?.ledger_local_name || "",
        account_group: formData?.account_group || "SUNDRY CREDITORS",
        maintain_billwise: formData?.maintain_billwise || false,
        is_customer: formData?.is_customer || false,
        is_vendor: formData?.is_vendor || false,
        opening_type: formData?.opening_type || "Credit",
        opening_balance: Number(formData?.opening_balance || 0),
        phone_number: formData?.phone_number || "",
        pricelist: formData?.pricelist || "",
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

      if (drawerMode === "create") {
        await createSupplier(payload);
      } else {
        if (!selectedSupplier) return;

        const isCustomerRow =
          "is_vendor" in selectedSupplier &&
          !("is_customer" in selectedSupplier);

        if (isCustomerRow) {
          await updateCustomer(selectedSupplier.id, {
            ...payload,
            is_vendor: payload.is_customer,
          });
        } else {
          await updateSupplier(selectedSupplier.id, payload);
        }
      }

      loadSuppliers();
      loadSummary();
      setOpenDrawer(false);
    } catch (error: any) {
      const message = error?.response?.data?.detail || "Something went wrong";
      setErrorMessage(message);
      setErrorPopup(true);
      console.log(error);
    }
  };

  const handleConfirmStatus = async () => {
    try {
      if (!selectedSupplier) return;

      const isCustomerRow =
        "is_vendor" in selectedSupplier && !("is_customer" in selectedSupplier);

      if (isCustomerRow) {
        await updateCustomer(selectedSupplier.id, {
          ...selectedSupplier,
          status: pendingStatus,
        });
      } else {
        await updateSupplier(selectedSupplier.id, {
          ...selectedSupplier,
          status: pendingStatus,
        });
      }

      loadSuppliers();
      loadSummary();
      setOpenStatusPopup(false);
      setOpenDrawer(false);
    } catch (error) {
      console.log(error);
    }
  };

  const handleStatusChange = (status: string) => {
    setPendingStatus(status);
    setOpenStatusPopup(true);
  };

  useEffect(() => {
    loadSuppliers();
    loadSummary();
  }, []);

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="supplier" />

        <MineWhiteBody>
          <BillingHeaderCard
            type="supplier"
            onCreateClick={handleCreateSupplier}
            onPrintClick={handlePrintSuppliers}
          />

          <div className="border-b border-gray-200 p-4">
            <CreditSummaryCards type="supplier" summary={summary} />
          </div>

          <SearchAndNavigateRow
            columns={filterColumns}
            onFilter={applyFilter}
          />

          <div className="p-4">
            <NormalTable<Supplier>
              columns={columns}
              data={filteredData}
              pagination
              expandable
              actions={{ edit: true, print: true }}
              onActionClick={(type, row) => {
                if (type === "edit") handleEditSupplier(row);
                if (type === "print") handlePrintSingleSupplier(row);
              }}
            />
          </div>
        </MineWhiteBody>
      </div>

      <RightDrawer
        open={openDrawer}
        onClose={() => setOpenDrawer(false)}
        title={drawerMode === "create" ? "Create Supplier" : "Edit Supplier"}
        submitLabel={drawerMode === "create" ? "CREATE" : "UPDATE"}
        onSubmit={handleSubmit}
      >
        <CustomerForm
          formType="supplier"
          mode={drawerMode}
          initialData={selectedSupplier}
          setFormData={setFormData}
          onStatusChange={handleStatusChange}
        />
      </RightDrawer>

      <DeleteConfirmPopup
        open={openStatusPopup}
        title={
          pendingStatus === "Suspended"
            ? "Suspend Supplier"
            : "Activate Supplier"
        }
        message={
          pendingStatus === "Suspended"
            ? "Are you sure you want to suspend this supplier?"
            : "Are you sure you want to activate this supplier?"
        }
        onClose={() => setOpenStatusPopup(false)}
        onConfirm={handleConfirmStatus}
      />

      <DeleteConfirmPopup
        open={errorPopup}
        title="Error"
        message={errorMessage}
        onClose={() => setErrorPopup(false)}
        onConfirm={() => setErrorPopup(false)}
      />
    </Layout>
  );
}
