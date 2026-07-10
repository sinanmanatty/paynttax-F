import { useEffect, useState } from "react";

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import RightDrawer from "../../components/common/RightDrawer";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";

import UnitForm from "../../components/creation/unitiForm";
import { unitColumns } from "../../components/creation/unitColumns";
import { useTableFilter } from "../../components/hooks/useTableFilter";
import { usePrintModal } from "../../context/PrintModalContext";
import { getResponseList } from "../../utils/apiResponse";
import type { Unit } from "../../types/creationTable";

import {
  getUnits,
  createUnit,
  updateUnit,
  checkUnitEditable,
} from "../../services/creations/unitService";

export default function UnitPage() {
  const [units, setUnits] = useState<Unit[]>([]);
  const [openDrawer, setOpenDrawer] = useState(false);
  const [drawerMode, setDrawerMode] = useState<"create" | "edit">("create");
  const [selectedUnit, setSelectedUnit] = useState<Unit | null>(null);
  const [formData, setFormData] = useState<any>(null);
  const [errorPopup, setErrorPopup] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const { openPrintForm } = usePrintModal();
  const { filteredData, applyFilter } = useTableFilter(units);

  const filterColumns = unitColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  const handlePrintUnits = () => {
    openPrintForm("unit", {
      title: "Units",
      columns: filterColumns,
      rows: filteredData,
    });
  };

  const handlePrintSingleUnit = (unit: Unit) => {
    openPrintForm("unit", {
      title: "Unit",
      columns: filterColumns,
      rows: [unit],
    });
  };

  const loadUnits = async () => {
    try {
      const res = await getUnits();
      setUnits(getResponseList<Unit>(res));
    } catch (err) {
      console.log(err);
      setUnits([]);
    }
  };

  useEffect(() => {
    loadUnits();
  }, []);

  const handleCreateUnit = () => {
    setDrawerMode("create");
    setSelectedUnit(null);
    setFormData(null);
    setOpenDrawer(true);
  };

  const handleEditUnit = async (unit: Unit) => {
    try {
      await checkUnitEditable(unit.id);
      setDrawerMode("edit");
      setSelectedUnit(unit);
      setOpenDrawer(true);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.detail || "Something went wrong");
      setErrorPopup(true);
    }
  };

  const handleSubmit = async () => {
    try {
      const payload = {
        name: formData?.name || "",
        short_name: formData?.short_name || "",
        alternate_name: formData?.alternate_name || "",
        parent_unit: formData?.parent_unit || "",
        conversion: formData?.conversion || "",
        category: formData?.category || "QUANTITY",
      };

      if (drawerMode === "create") {
        await createUnit(payload);
      } else {
        if (!selectedUnit) return;
        await updateUnit(selectedUnit.id, payload);
      }

      loadUnits();
      setOpenDrawer(false);
    } catch (error: any) {
      const message = error?.response?.data?.detail || "Something went wrong";
      setErrorMessage(message);
      setErrorPopup(true);
    }
  };

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="unit" />

        <MineWhiteBody>
          <BillingHeaderCard
            type="unit"
            onCreateClick={handleCreateUnit}
            onPrintClick={handlePrintUnits}
          />

          <SearchAndNavigateRow
            columns={filterColumns}
            onFilter={applyFilter}
          />

          <div className="p-4">
            <NormalTable<Unit>
              columns={unitColumns}
              data={filteredData}
              pagination
              actions={{ edit: true, print: true }}
              onActionClick={(type, row) => {
                if (type === "edit") handleEditUnit(row);
                if (type === "print") handlePrintSingleUnit(row);
              }}
            />
          </div>
        </MineWhiteBody>
      </div>

      <RightDrawer
        open={openDrawer}
        onClose={() => setOpenDrawer(false)}
        title={drawerMode === "create" ? "Create Unit" : "Edit Unit"}
        submitLabel={drawerMode === "create" ? "CREATE" : "UPDATE"}
        onSubmit={handleSubmit}
      >
        <UnitForm
          mode={drawerMode}
          initialData={selectedUnit}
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
