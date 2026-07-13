import { useEffect, useState } from "react";
import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import RightDrawer from "../../components/common/RightDrawer";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";
import WarehouseForm from "../../components/creation/WarehouseForm";
import { warehouseColumns } from "../../components/creation/warehouseColumns";
import {
  getWarehouses,
  createWarehouse,
  updateWarehouse,
  checkWarehouseEditable,
} from "../../services/creations/warehouseService";
import { useTableFilter } from "../../components/hooks/useTableFilter";
import { usePrintModal } from "../../context/PrintModalContext";
import { getResponseList } from "../../utils/apiResponse";
import type { Warehouse } from "../../types/creationTable";

export default function WarehousePage() {
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [openDrawer, setOpenDrawer] = useState(false);
  const [drawerMode, setDrawerMode] = useState<"create" | "edit">("create");
  const [selectedWarehouse, setSelectedWarehouse] = useState<Warehouse | null>(
    null,
  );
  const [formData, setFormData] = useState<any>(null);
  const [errorPopup, setErrorPopup] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const { openPrintForm } = usePrintModal();
  const { filteredData, applyFilter } = useTableFilter(warehouses);

  const loadWarehouses = async () => {
    try {
      const res = await getWarehouses();
      setWarehouses(getResponseList<Warehouse>(res));
    } catch (err) {
      console.log(err);
      setWarehouses([]);
    }
  };

  useEffect(() => {
    loadWarehouses();
  }, []);

  const filterColumns = warehouseColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({ key: col.key as string, label: col.label as string }));

  const handleCreateWarehouse = () => {
    setDrawerMode("create");
    setSelectedWarehouse(null);
    setFormData(null);
    setOpenDrawer(true);
  };

  const handleEditWarehouse = async (warehouse: Warehouse) => {
    try {
      await checkWarehouseEditable(warehouse.id);
      setDrawerMode("edit");
      setSelectedWarehouse(warehouse);
      setOpenDrawer(true);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.detail || "Something went wrong");
      setErrorPopup(true);
    }
  };

  const handlePrintClick = () => {
    openPrintForm("warehouse", {
      title: "Warehouses",
      columns: filterColumns,
      rows: filteredData,
    });
  };

  const handlePrintRow = (row: Warehouse) => {
    openPrintForm("warehouse", {
      title: "Warehouse",
      columns: filterColumns,
      rows: [row],
    });
  };

  const handleSubmit = async () => {
    try {
      const payload = {
        name: formData?.name || "",
        code: formData?.code || "",
        local_name: formData?.local_name || "",
        location: formData?.location || "",
        category: formData?.category || "",
        additional_info: formData?.additional_info || "",
      };

      if (drawerMode === "create") {
        await createWarehouse(payload);
      } else {
        if (!selectedWarehouse) return;
        await updateWarehouse(selectedWarehouse.id, payload);
      }

      loadWarehouses();
      setOpenDrawer(false);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.detail || "Something went wrong");
      setErrorPopup(true);
    }
  };

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="warehouse" />

        <MineWhiteBody>
          <BillingHeaderCard
            type="warehouse"
            onCreateClick={handleCreateWarehouse}
            onPrintClick={handlePrintClick}
          />

          <SearchAndNavigateRow
            columns={filterColumns}
            onFilter={(filters) => applyFilter(filters)}
          />

          <div className="p-4">
            <NormalTable<Warehouse>
              columns={warehouseColumns}
              data={filteredData}
              pagination
              actions={{ edit: true, print: true }}
              onActionClick={(type, row) => {
                if (type === "edit") handleEditWarehouse(row);
                if (type === "print") handlePrintRow(row);
              }}
            />
          </div>
        </MineWhiteBody>
      </div>

      <RightDrawer
        open={openDrawer}
        onClose={() => setOpenDrawer(false)}
        title={drawerMode === "create" ? "Create Warehouse" : "Edit Warehouse"}
        submitLabel={drawerMode === "create" ? "CREATE" : "UPDATE"}
        onSubmit={handleSubmit}
      >
        <WarehouseForm
          mode={drawerMode}
          initialData={selectedWarehouse}
          setFormData={setFormData}
        />
      </RightDrawer>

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
