import { formatDateTimeInTenantTz } from "../../utils/timezoneFormat";
import { useEffect, useState } from "react";

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import RightDrawer from "../../components/common/RightDrawer";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";

import { useAuthStore } from "../../store/authStore";
import type { Ledger } from "../../types/creationTable";
import LedgerForm from "../../components/creation/LedgerForm";
import CustomerForm from "../../components/creation/CustomerForm";
import { ledgerColumns } from "../../components/creation/ledgerColumns";
import { useTableFilter } from "../../components/hooks/useTableFilter";
import { usePrintModal } from "../../context/PrintModalContext";
import { getResponseList, getResponseObject } from "../../utils/apiResponse";
import { apiErrorMessage } from "../../utils/apiError";
import { exportTableToExcel } from "../../utils/exportToExcel";
import ImportWizard from "../../components/importExport/ImportWizard";

import {
  getAllLedgers,
  createLedger,
  updateLedger,
} from "../../services/creations/ledgerService";
import {
  getCustomerById,
  updateCustomer,
} from "../../services/creations/customerService";
import {
  getSupplierById,
  updateSupplier,
} from "../../services/creations/supplierService";

export default function LedgerPage() {
  const [ledgers, setLedgers] = useState<Ledger[]>([]);
  const [formData, setFormData] = useState<any>(null);
  const [openDrawer, setOpenDrawer] = useState(false);
  const [openStatusPopup, setOpenStatusPopup] = useState(false);
  const [pendingStatus, setPendingStatus] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [drawerMode, setDrawerMode] = useState<"create" | "edit">("create");
  const [errorPopup, setErrorPopup] = useState(false);
  const [selectedLedger, setSelectedLedger] = useState<any>(null);
  const [formKey, setFormKey] = useState(0);
  const [importOpen, setImportOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editSource, setEditSource] = useState<
    "ledger" | "customer" | "supplier"
  >("ledger");

  const { openPrintForm } = usePrintModal();
  const { filteredData, applyFilter } = useTableFilter(ledgers);

  const role = useAuthStore((state) => state.role);
  const isAdmin = role === "admin";
  const columns = ledgerColumns(isAdmin);

  const filterColumns = columns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  const printColumns = [
    { key: "ledger_name", label: "Ledger Name" },
    { key: "ledger_code", label: "Ledger Code" },
    { key: "account_group", label: "Account Group" },
    { key: "opening_type", label: "Opening Type" },
    { key: "opening_balance", label: "Opening Balance" },
    { key: "phone_number", label: "Phone Number" },
    { key: "email", label: "Email" },
    { key: "status", label: "Status" },
  ];

  const formatLedgerInfo = (ledger: Ledger) => ({
    ...ledger,
    info: [
      { label: "Ledger Name", value: ledger.ledger_name || "-" },
      { label: "Ledger Code", value: ledger.ledger_code || "-" },
      { label: "Ledger Local Name", value: ledger.ledger_local_name || "-" },
      { label: "Account Group", value: ledger.account_group || "-" },
      { label: "Opening Type", value: ledger.opening_type || "-" },
      { label: "Opening Balance", value: ledger.opening_balance ?? 0 },
      { label: "Maintain BillWise", value: ledger.maintain_billwise ? "Yes" : "No" },
      { label: "Taxable", value: ledger.taxable ? "Yes" : "No" },
      { label: "List in Payment Mode", value: ledger.list_in_payment_mode ? "Yes" : "No" },
      { label: "Sub Ledger", value: ledger.sub_ledger ? "Yes" : "No" },
      { label: "Status", value: ledger.status || "-" },
      { label: "Created By", value: ledger.created_by || ledger.created_by_admin || "-" },
      {
        label: "Created At",
        value: ledger.created_at ? formatDateTimeInTenantTz(ledger.created_at) : "-",
      },
    ],
  });

  const loadLedgers = async () => {
    try {
      const res = await getAllLedgers();
      setLedgers(getResponseList<Ledger>(res).map(formatLedgerInfo));
    } catch (err: any) {
      setLedgers([]);
      setErrorMessage(err?.response?.data?.detail || err?.message || "Unable to load ledgers");
      setErrorPopup(true);
    }
  };

  const handlePrintLedgers = () => {
    openPrintForm("ledger", {
      title: "Ledgers",
      columns: printColumns,
      rows: filteredData,
    });
  };

  const handleCreateLedger = () => {
    setDrawerMode("create");
    setSelectedLedger(null);
    setFormData(null);
    setEditSource("ledger");
    setFormKey((key) => key + 1);
    setOpenDrawer(true);
  };

  const handleEditLedger = async (ledger: any) => {
    setDrawerMode("edit");
    setFormData(null);
    setFormKey((key) => key + 1);

    try {
      if (ledger.customer_id) {
        const res = await getCustomerById(ledger.customer_id);
        setEditSource("customer");
        setSelectedLedger(getResponseObject(res, ledger));
      } else if (ledger.supplier_id) {
        const res = await getSupplierById(ledger.supplier_id);
        setEditSource("supplier");
        setSelectedLedger(getResponseObject(res, ledger));
      } else {
        setEditSource("ledger");
        setSelectedLedger(ledger);
      }

      setOpenDrawer(true);
    } catch (err: any) {
      setErrorMessage(err?.response?.data?.detail || err?.message || "Unable to open ledger details");
      setErrorPopup(true);
    }
  };

  const handleSubmit = async () => {
    // Guards against a fast double-click firing two create/update requests
    // before the first responds — that's how "Cash" and "Cash" could end
    // up as two separate ledger rows (see uq_ledgers_admin_lower_name /
    // ledgerRepository.create_ledger for the DB/backend side of this fix).
    if (submitting) return;
    if (editSource === "ledger") {
      if (!formData?.ledger_name?.trim()) {
        setErrorMessage("Ledger Name is required.");
        setErrorPopup(true);
        return;
      }
      if (!formData?.ledger_code?.trim()) {
        setErrorMessage("Ledger Code is required.");
        setErrorPopup(true);
        return;
      }
      if (!formData?.account_group?.trim()) {
        setErrorMessage("Account Group is required.");
        setErrorPopup(true);
        return;
      }
    }
    setSubmitting(true);
    try {
      if (editSource === "customer") {
        await updateCustomer(selectedLedger.id, formData);
      } else if (editSource === "supplier") {
        await updateSupplier(selectedLedger.id, formData);
      } else if (drawerMode === "create") {
        await createLedger(formData);
      } else {
        await updateLedger(selectedLedger.id, formData);
      }

      loadLedgers();
      setFormData(null);
      setSelectedLedger(null);
      setOpenDrawer(false);
    } catch (error: any) {
      setErrorMessage(apiErrorMessage(error, "Something went wrong"));
      setErrorPopup(true);
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmStatus = async () => {
    try {
      if (!selectedLedger) return;

      await updateLedger(selectedLedger.id, {
        ...selectedLedger,
        status: pendingStatus,
      });

      loadLedgers();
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
    loadLedgers();
  }, []);

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="ledger" />
        <ModuleTabs type="creation" />

        <MineWhiteBody>
          <BillingHeaderCard
            type="ledger"
             onAction={(action) => {
              if (action === "export") exportTableToExcel(printColumns, filteredData, "ledger");
              if (action === "import") setImportOpen(true);
            }}
            onCreateClick={handleCreateLedger}
            onPrintClick={handlePrintLedgers}

          />

          <SearchAndNavigateRow
            columns={filterColumns}
            onFilter={applyFilter}
          />

          <div className="p-4">
            <NormalTable<Ledger>
              columns={columns}
              data={filteredData}
              pagination
              actions={{ edit: true }}
              onActionClick={(type, row) => {
                if (type === "edit") handleEditLedger(row);
              }}
            />
          </div>
        </MineWhiteBody>
      </div>

      <RightDrawer
        open={openDrawer}
        onClose={() => setOpenDrawer(false)}
        title={
          editSource === "customer"
            ? "Edit Customer"
            : editSource === "supplier"
              ? "Edit Supplier"
              : drawerMode === "create"
                ? "Create Ledger"
                : "Edit Ledger"
        }
        submitLabel={drawerMode === "create" ? "CREATE" : "UPDATE"}
        onSubmit={handleSubmit}
        submitDisabled={submitting}
      >
        {editSource === "customer" ? (
          <CustomerForm
            key={`customer-${selectedLedger?.id ?? "new"}-${formKey}`}
            formType="customer"
            mode={drawerMode}
            initialData={selectedLedger}
            setFormData={setFormData}
            onStatusChange={handleStatusChange}
          />
        ) : editSource === "supplier" ? (
          <CustomerForm
            key={`supplier-${selectedLedger?.id ?? "new"}-${formKey}`}
            formType="supplier"
            mode={drawerMode}
            initialData={selectedLedger}
            setFormData={setFormData}
            onStatusChange={handleStatusChange}
          />
        ) : (
          <LedgerForm
            key={`${drawerMode}-${selectedLedger?.id ?? "new"}-${formKey}`}
            mode={drawerMode}
            initialData={selectedLedger}
            setFormData={setFormData}
            onStatusChange={handleStatusChange}
          />
        )}
      </RightDrawer>

      <DeleteConfirmPopup
        open={openStatusPopup}
        title={
          pendingStatus === "Suspended" ? "Suspend Ledger" : "Activate Ledger"
        }
        message={
          pendingStatus === "Suspended"
            ? "Are you sure you want to suspend this ledger?"
            : "Are you sure you want to activate this ledger?"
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

      <ImportWizard
        open={importOpen}
        onClose={() => setImportOpen(false)}
        entity="ledger"
        entityLabel="Ledger"
        onImported={loadLedgers}
      />
    </Layout>
  );
}
