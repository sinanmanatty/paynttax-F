import { useEffect, useState } from "react";
import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import RightDrawer from "../../components/common/RightDrawer";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";
import VehicleForm from "../../components/creation/VehicleForm";
import { vehicleColumns } from "../../components/creation/vehicleColumns";
import {
  getVehicles,
  createVehicle,
  updateVehicle,
  checkVehicleEditable,
} from "../../services/creations/vehicleService";
import { useTableFilter } from "../../components/hooks/useTableFilter";
import { usePrintModal } from "../../context/PrintModalContext";
import { getResponseList } from "../../utils/apiResponse";
import type { Vehicle } from "../../types/creationTable";

export default function VehiclePage() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [openDrawer, setOpenDrawer] = useState(false);
  const [drawerMode, setDrawerMode] = useState<"create" | "edit">("create");
  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(null);
  const [formData, setFormData] = useState<any>(null);
  const [errorPopup, setErrorPopup] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const { openPrintForm } = usePrintModal();
  const { filteredData, applyFilter } = useTableFilter(vehicles);

  const loadVehicles = async () => {
    try {
      const res = await getVehicles();
      const rows = getResponseList<Vehicle>(res);
      if (import.meta.env.DEV) {
        console.log("[VehiclePage] raw response:", res);
        console.log("[VehiclePage] parsed rows:", rows.length, rows);
      }
      setVehicles(rows);
    } catch (err) {
      console.log(err);
      if (import.meta.env.DEV) {
        console.error("[VehiclePage] load failed:", err);
      }
      setVehicles([]);
    }
  };

  useEffect(() => {
    loadVehicles();
  }, []);

  const filterColumns = vehicleColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({ key: col.key as string, label: col.label as string }));

  const handleCreateVehicle = () => {
    setDrawerMode("create");
    setSelectedVehicle(null);
    setFormData(null);
    setOpenDrawer(true);
  };

  const handleEditVehicle = async (vehicle: Vehicle) => {
    try {
      await checkVehicleEditable(vehicle.id);
      setDrawerMode("edit");
      setSelectedVehicle(vehicle);
      setOpenDrawer(true);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.detail || "Something went wrong");
      setErrorPopup(true);
    }
  };

  const handlePrintClick = () => {
    openPrintForm("vehicle", {
      title: "Vehicles",
      columns: filterColumns,
      rows: filteredData,
    });
  };

  const handlePrintRow = (row: Vehicle) => {
    openPrintForm("vehicle", {
      title: "Vehicle",
      columns: filterColumns,
      rows: [row],
    });
  };

  const handleSubmit = async () => {
    try {
      const payload = {
        name: formData?.name || "",
        number: formData?.number || "",
        driver: formData?.driver || "",
        employee: formData?.employee || "",
        series: formData?.series || "",
        rto: formData?.rto || "",
        additional_info: formData?.additional_info || "",
      };

      if (drawerMode === "create") {
        await createVehicle(payload);
      } else {
        if (!selectedVehicle) return;
        await updateVehicle(selectedVehicle.id, payload);
      }

      loadVehicles();
      setOpenDrawer(false);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.detail || "Something went wrong");
      setErrorPopup(true);
    }
  };

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="vehicle" />

        <MineWhiteBody>
          <BillingHeaderCard
            type="vehicle"
            onCreateClick={handleCreateVehicle}
            onPrintClick={handlePrintClick}
          />

          <SearchAndNavigateRow
            columns={filterColumns}
            onFilter={(filters) => applyFilter(filters)}
          />

          <div className="p-4">
            <NormalTable<Vehicle>
              columns={vehicleColumns}
              data={filteredData}
              pagination
              actions={{ edit: true, print: true }}
              onActionClick={(type, row) => {
                if (type === "edit") handleEditVehicle(row);
                if (type === "print") handlePrintRow(row);
              }}
            />
          </div>
        </MineWhiteBody>
      </div>

      <RightDrawer
        open={openDrawer}
        onClose={() => setOpenDrawer(false)}
        title={drawerMode === "create" ? "Create Vehicle" : "Edit Vehicle"}
        submitLabel={drawerMode === "create" ? "CREATE" : "UPDATE"}
        onSubmit={handleSubmit}
      >
        <VehicleForm
          mode={drawerMode}
          initialData={selectedVehicle}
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
