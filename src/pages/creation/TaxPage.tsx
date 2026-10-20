import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import RightDrawer from "../../components/common/RightDrawer";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";

import { useAuthStore } from "../../store/authStore";
import type { Tax } from "../../types/creationTable";
import TaxForm from "../../components/creation/TaxForm";
import { taxColumns } from "../../components/creation/taxColumns";
import { useTableFilter } from "../../components/hooks/useTableFilter";
import { usePrintModal } from "../../context/PrintModalContext";
import { getResponseList } from "../../utils/apiResponse";
import { exportTableToExcel } from "../../utils/exportToExcel";
import ImportWizard from "../../components/importExport/ImportWizard";

import { getAllTaxes, createTax, updateTax } from "../../services/creations/taxService";

interface TaxPageProps {
  pageTitle?: string;
  breadcrumbLabel?: string;
  sectionTabs?: ReactNode;
}

export default function TaxPage({
  pageTitle,
  breadcrumbLabel,
  sectionTabs,
}: TaxPageProps = {}) {
  const navigate = useNavigate();
  const [taxes, setTaxes] = useState<Tax[]>([]);
  const [formData, setFormData] = useState<any>(null);
  const [openDrawer, setOpenDrawer] = useState(false);
  const [openStatusPopup, setOpenStatusPopup] = useState(false);
  const [pendingStatus, setPendingStatus] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [drawerMode, setDrawerMode] = useState<"create" | "edit">("create");
  const [errorPopup, setErrorPopup] = useState(false);
  const [selectedTax, setSelectedTax] = useState<any>(null);
  const [formKey, setFormKey] = useState(0);
  const [importOpen, setImportOpen] = useState(false);
  const [formValid, setFormValid] = useState(true);

  const { openPrintForm } = usePrintModal();
  const { filteredData, applyFilter } = useTableFilter(taxes);

  const role = useAuthStore((state) => state.role);
  const isAdmin = role === "admin";
  const columns = taxColumns(isAdmin);

  const filterColumns = columns
    .filter((col) => col.key && col.label)
    .map((col) => ({ key: col.key as string, label: col.label as string }));

  const printColumns = [
    { key: "tax_name", label: "Tax Name" },
    { key: "tax_code", label: "Tax Code" },
    { key: "tax_model_name", label: "Tax Model" },
    { key: "purchase_rate", label: "Purchase Rate" },
    { key: "sales_rate", label: "Sales Rate" },
    { key: "calculation_type", label: "Calculation Type" },
    { key: "country", label: "Country" },
    { key: "state", label: "State" },
    { key: "status", label: "Status" },
  ];

  const loadTaxes = async () => {
    try {
      const res = await getAllTaxes();
      setTaxes(getResponseList<Tax>(res));
    } catch (err: any) {
      setTaxes([]);
      setErrorMessage(err?.response?.data?.detail || err?.message || "Unable to load taxes");
      setErrorPopup(true);
    }
  };

  const handlePrintTaxes = () => {
    openPrintForm("tax", {
      title: "Taxes",
      columns: printColumns,
      rows: filteredData,
    });
  };

  const handlePrintSingle = (tax: Tax) => {
    openPrintForm("tax", {
      title: "Tax",
      columns: printColumns,
      rows: [tax],
    });
  };

  const handleCreate = () => {
    setDrawerMode("create");
    setSelectedTax(null);
    setFormData(null);
    setFormValid(true);
    setFormKey((key) => key + 1);
    setOpenDrawer(true);
  };

  const handleEdit = (tax: any) => {
    setDrawerMode("edit");
    setFormData(null);
    setFormValid(true);
    setFormKey((key) => key + 1);
    setSelectedTax(tax);
    setOpenDrawer(true);
  };

  const handleSubmit = async () => {
    try {
      if (drawerMode === "create") {
        await createTax(formData);
      } else {
        await updateTax(selectedTax.id, formData);
      }
      loadTaxes();
      setFormData(null);
      setSelectedTax(null);
      setOpenDrawer(false);
    } catch (error: any) {
      const message = error?.response?.data?.detail || "Something went wrong";
      setErrorMessage(message);
      setErrorPopup(true);
    }
  };

  const handleConfirmStatus = async () => {
    try {
      if (!selectedTax) return;
      await updateTax(selectedTax.id, { ...selectedTax, status: pendingStatus });
      loadTaxes();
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
    loadTaxes();
  }, []);

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="tax" label={breadcrumbLabel} />

        <MineWhiteBody>
          <BillingHeaderCard
            type="tax"
            title={pageTitle}
            onCreateClick={handleCreate}
            onPrintClick={handlePrintTaxes}
            onAction={(action) => {
              if (action === "export") exportTableToExcel(printColumns, filteredData, "tax");
              if (action === "import") setImportOpen(true);
            }}
          />

          {sectionTabs}

          <SearchAndNavigateRow columns={filterColumns} onFilter={applyFilter} />

          <div className="p-4">
            <NormalTable<Tax>
              columns={columns}
              data={filteredData}
              pagination
              expandable
              actions={{ edit: true, print: true, view: true }}
              onActionClick={(type, row) => {
                if (type === "edit") handleEdit(row);
                if (type === "print") handlePrintSingle(row);
                if (type === "view") navigate(`/creation/tax/${row.id}`);
              }}
            />
          </div>
        </MineWhiteBody>
      </div>

      <RightDrawer
        open={openDrawer}
        onClose={() => setOpenDrawer(false)}
        title={drawerMode === "create" ? "Create Tax" : "Edit Tax"}
        submitLabel={drawerMode === "create" ? "CREATE" : "UPDATE"}
        submitDisabled={!formValid}
        onSubmit={handleSubmit}
      >
        <TaxForm
          key={`${drawerMode}-${selectedTax?.id ?? "new"}-${formKey}`}
          mode={drawerMode}
          initialData={selectedTax}
          setFormData={setFormData}
          onStatusChange={handleStatusChange}
          onValidityChange={setFormValid}
        />
      </RightDrawer>

      <DeleteConfirmPopup
        open={openStatusPopup}
        title={pendingStatus === "Inactive" ? "Deactivate Tax" : "Activate Tax"}
        message={
          pendingStatus === "Inactive"
            ? "Are you sure you want to deactivate this tax?"
            : "Are you sure you want to activate this tax?"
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
        entity="tax"
        entityLabel="Tax"
        onImported={loadTaxes}
      />
    </Layout>
  );
}
