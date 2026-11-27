import { useEffect, useState } from "react";
import type { ReactNode } from "react";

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
import type { TaxModel } from "../../types/creationTable";
import TaxModelForm from "../../components/creation/TaxModelForm";
import { taxModelColumns } from "../../components/creation/taxModelColumns";
import { useTableFilter } from "../../components/hooks/useTableFilter";
import { usePrintModal } from "../../context/PrintModalContext";
import { getResponseList } from "../../utils/apiResponse";
import { exportTableToExcel } from "../../utils/exportToExcel";
import ImportWizard from "../../components/importExport/ImportWizard";

import {
  getAllTaxModels,
  createTaxModel,
  updateTaxModel,
} from "../../services/creations/taxModelService";

interface TaxModelPageProps {
  pageTitle?: string;
  breadcrumbLabel?: string;
  sectionTabs?: ReactNode;
}

export default function TaxModelPage({
  pageTitle,
  breadcrumbLabel,
  sectionTabs,
}: TaxModelPageProps = {}) {
  const [taxModels, setTaxModels] = useState<TaxModel[]>([]);
  const [formData, setFormData] = useState<any>(null);
  const [openDrawer, setOpenDrawer] = useState(false);
  const [openStatusPopup, setOpenStatusPopup] = useState(false);
  const [pendingStatus, setPendingStatus] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [drawerMode, setDrawerMode] = useState<"create" | "edit">("create");
  const [errorPopup, setErrorPopup] = useState(false);
  const [selectedTaxModel, setSelectedTaxModel] = useState<any>(null);
  const [formKey, setFormKey] = useState(0);
  const [importOpen, setImportOpen] = useState(false);

  const { openPrintForm } = usePrintModal();
  const { filteredData, applyFilter } = useTableFilter(taxModels);

  const role = useAuthStore((state) => state.role);
  const isAdmin = role === "admin";
  const columns = taxModelColumns(isAdmin);

  const filterColumns = columns
    .filter((col) => col.key && col.label)
    .map((col) => ({ key: col.key as string, label: col.label as string }));

  const printColumns = [
    { key: "name", label: "Tax Model Name" },
    { key: "code", label: "Code" },
    { key: "description", label: "Description" },
    { key: "status", label: "Status" },
  ];

  const loadTaxModels = async () => {
    try {
      const res = await getAllTaxModels();
      setTaxModels(getResponseList<TaxModel>(res));
    } catch (err: any) {
      setTaxModels([]);
      setErrorMessage(err?.response?.data?.detail || err?.message || "Unable to load tax models");
      setErrorPopup(true);
    }
  };

  const handlePrintTaxModels = () => {
    openPrintForm("tax_model", {
      title: "Tax Models",
      columns: printColumns,
      rows: filteredData,
    });
  };

  const handleCreate = () => {
    setDrawerMode("create");
    setSelectedTaxModel(null);
    setFormData(null);
    setFormKey((key) => key + 1);
    setOpenDrawer(true);
  };

  const handleEdit = (taxModel: any) => {
    setDrawerMode("edit");
    setFormData(null);
    setFormKey((key) => key + 1);
    setSelectedTaxModel(taxModel);
    setOpenDrawer(true);
  };

  const handleSubmit = async () => {
    if (!formData?.name?.trim()) {
      setErrorMessage("Tax Model Name is required.");
      setErrorPopup(true);
      return;
    }
    try {
      if (drawerMode === "create") {
        await createTaxModel(formData);
      } else {
        await updateTaxModel(selectedTaxModel.id, formData);
      }
      loadTaxModels();
      setFormData(null);
      setSelectedTaxModel(null);
      setOpenDrawer(false);
    } catch (error: any) {
      const detail = error?.response?.data?.detail;
      const message = Array.isArray(detail)
        ? detail.map((d: any) => d?.msg || String(d)).join("; ")
        : detail || "Something went wrong";
      setErrorMessage(message);
      setErrorPopup(true);
    }
  };

  const handleConfirmStatus = async () => {
    try {
      if (!selectedTaxModel) return;
      await updateTaxModel(selectedTaxModel.id, {
        ...selectedTaxModel,
        status: pendingStatus,
      });
      loadTaxModels();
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
    loadTaxModels();
  }, []);

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="tax_model" label={breadcrumbLabel} />
        <ModuleTabs type="creation" />

        <MineWhiteBody>
          <BillingHeaderCard
            type="tax_model"
            title={pageTitle}
            onCreateClick={handleCreate}
            onPrintClick={handlePrintTaxModels}
            onAction={(action) => {
              if (action === "export") exportTableToExcel(printColumns, filteredData, "tax_model");
              if (action === "import") setImportOpen(true);
            }}
          />

          {sectionTabs}

          <SearchAndNavigateRow columns={filterColumns} onFilter={applyFilter} />

          <div className="p-4">
            <NormalTable<TaxModel>
              columns={columns}
              data={filteredData}
              pagination
              actions={{ edit: true }}
              onActionClick={(type, row) => {
                if (type === "edit") handleEdit(row);
              }}
            />
          </div>
        </MineWhiteBody>
      </div>

      <RightDrawer
        open={openDrawer}
        onClose={() => setOpenDrawer(false)}
        title={drawerMode === "create" ? "Create Tax Model" : "Edit Tax Model"}
        submitLabel={drawerMode === "create" ? "CREATE" : "UPDATE"}
        onSubmit={handleSubmit}
      >
        <TaxModelForm
          key={`${drawerMode}-${selectedTaxModel?.id ?? "new"}-${formKey}`}
          mode={drawerMode}
          initialData={selectedTaxModel}
          setFormData={setFormData}
          onStatusChange={handleStatusChange}
        />
      </RightDrawer>

      <DeleteConfirmPopup
        open={openStatusPopup}
        title={pendingStatus === "Inactive" ? "Deactivate Tax Model" : "Activate Tax Model"}
        message={
          pendingStatus === "Inactive"
            ? "Are you sure you want to deactivate this tax model?"
            : "Are you sure you want to activate this tax model?"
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
        entity="tax_model"
        entityLabel="Tax Model"
        onImported={loadTaxModels}
      />
    </Layout>
  );
}
