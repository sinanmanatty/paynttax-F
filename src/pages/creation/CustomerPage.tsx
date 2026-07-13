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

import type { Customer, Supplier } from "../../types/creationTable";

import CustomerForm from "../../components/creation/CustomerForm";
import { customerColumns } from "../../components/creation/customerColumns";
import { updateSupplier } from "../../services/creations/supplierService";
import {
  getAllCustomers,
  getCustomerSummary,
  createCustomer,
  updateCustomer,
} from "../../services/creations/customerService";

export default function CustomerPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [summary, setSummary] = useState({
    total_customers: 0,
    active_customers: 0,
    credit_customers: 0,
  });

  const [formData, setFormData] = useState<any>(null);
  const [openDrawer, setOpenDrawer] = useState(false);
  const [openStatusPopup, setOpenStatusPopup] = useState(false);
  const [pendingStatus, setPendingStatus] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [drawerMode, setDrawerMode] = useState<"create" | "edit">("create");
  const [errorPopup, setErrorPopup] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<
    Customer | Supplier | null
  >(null);

  const { openPrintForm } = usePrintModal();
  const { filteredData, applyFilter } = useTableFilter(customers);

  const role = useAuthStore((state) => state.role);
  const isAdmin = role === "admin";
  const columns = customerColumns(isAdmin);

  const filterColumns = columns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  const printColumns = [
    { key: "ledger_name", label: "Customer Name" },
    { key: "ledger_code", label: "Code" },
    { key: "phone_number", label: "Phone Number" },
    { key: "mobile", label: "Mobile" },
    { key: "email", label: "Email" },
    { key: "address", label: "Address" },
    { key: "opening_balance", label: "Opening Balance" },
    { key: "status", label: "Status" },
  ];

  const loadCustomers = async () => {
    try {
      const res = await getAllCustomers({ direct_only: true });
      setCustomers(getResponseList<Customer>(res));
    } catch (err) {
      console.log(err);
      setCustomers([]);
    }
  };

  const loadSummary = async () => {
    try {
      const res = await getCustomerSummary();
      setSummary(
        getResponseObject(res, {
          total_customers: 0,
          active_customers: 0,
          credit_customers: 0,
        }),
      );
    } catch (err) {
      console.log(err);
    }
  };

  const handleCreateCustomer = () => {
    setDrawerMode("create");
    setSelectedCustomer(null);
    setFormData(null);
    setOpenDrawer(true);
  };

  const handleEditCustomer = (customer: Customer) => {
    setDrawerMode("edit");
    setSelectedCustomer(customer);
    setOpenDrawer(true);
  };

  const handlePrintCustomers = () => {
    openPrintForm("customer", {
      title: "Customers",
      columns: printColumns,
      rows: filteredData,
    });
  };

  const handlePrintSingleCustomer = (customer: Customer) => {
    openPrintForm("customer", {
      title: "Customer",
      columns: printColumns,
      rows: [customer],
    });
  };

  const handleSubmit = async () => {
    try {
      const payload = {
        ledger_name: formData?.ledger_name || "",
        ledger_code: formData?.ledger_code || "",
        ledger_local_name: formData?.ledger_local_name || "",
        account_group: formData?.account_group || "SUNDRY DEBTORS",
        maintain_billwise: formData?.maintain_billwise || false,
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
        await createCustomer(payload);
      } else {
        if (!selectedCustomer) return;

        const isSupplierRow =
          "is_customer" in selectedCustomer &&
          !("is_vendor" in selectedCustomer);

        if (isSupplierRow) {
          await updateSupplier(selectedCustomer.id, {
            ...payload,
            is_customer: payload.is_vendor,
            is_vendor: undefined,
          });
        } else {
          await updateCustomer(selectedCustomer.id, payload);
        }
      }

      loadCustomers();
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
      if (!selectedCustomer) return;

      await updateCustomer(selectedCustomer.id, {
        ...selectedCustomer,
        status: pendingStatus,
      });

      loadCustomers();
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
    loadCustomers();
    loadSummary();
  }, []);

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="customer" />

        <MineWhiteBody>
          <BillingHeaderCard
            type="customer"
            onCreateClick={handleCreateCustomer}
            onPrintClick={handlePrintCustomers}
          />

          <div className="border-b border-gray-200 p-4">
            <CreditSummaryCards type="customer" summary={summary} />
          </div>

          <SearchAndNavigateRow
            columns={filterColumns}
            onFilter={applyFilter}
          />

          <div className="p-4">
            <NormalTable<Customer>
              columns={columns}
              data={filteredData}
              pagination
              expandable
              actions={{ edit: true, print: true }}
              onActionClick={(type, row) => {
                if (type === "edit") handleEditCustomer(row);
                if (type === "print") handlePrintSingleCustomer(row);
              }}
            />
          </div>
        </MineWhiteBody>
      </div>

      <RightDrawer
        open={openDrawer}
        onClose={() => setOpenDrawer(false)}
        title={drawerMode === "create" ? "Create Customer" : "Edit Customer"}
        submitLabel={drawerMode === "create" ? "CREATE" : "UPDATE"}
        onSubmit={handleSubmit}
      >
        <CustomerForm
          formType="customer"
          mode={drawerMode}
          initialData={selectedCustomer}
          setFormData={setFormData}
          onStatusChange={handleStatusChange}
        />
      </RightDrawer>

      <DeleteConfirmPopup
        open={openStatusPopup}
        title={
          pendingStatus === "Suspended"
            ? "Suspend Customer"
            : "Activate Customer"
        }
        message={
          pendingStatus === "Suspended"
            ? "Are you sure you want to suspend this customer?"
            : "Are you sure you want to activate this customer?"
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
