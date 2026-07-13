import { useEffect, useState } from "react";
import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import RightDrawer from "../../components/common/RightDrawer";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";
import DepartmentForm from "../../components/creation/DepartmentForm";
import { departmentColumns } from "../../components/creation/departmentColumns";
import {
  getDepartments,
  createDepartment,
  updateDepartment,
  checkDepartmentEditable,
} from "../../services/creations/departmentService";
import { useTableFilter } from "../../components/hooks/useTableFilter";
import { usePrintModal } from "../../context/PrintModalContext";
import { getResponseList } from "../../utils/apiResponse";
import type { Department } from "../../types/creationTable";

export default function DepartmentPage() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [openDrawer, setOpenDrawer] = useState(false);
  const [drawerMode, setDrawerMode] = useState<"create" | "edit">("create");
  const [selectedDepartment, setSelectedDepartment] =
    useState<Department | null>(null);
  const [formData, setFormData] = useState<any>(null);
  const [errorPopup, setErrorPopup] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const { openPrintForm } = usePrintModal();
  const { filteredData, applyFilter } = useTableFilter(departments);

  const loadDepartments = async () => {
    try {
      const res = await getDepartments();
      setDepartments(getResponseList<Department>(res));
    } catch (err) {
      console.log(err);
      setDepartments([]);
    }
  };

  useEffect(() => {
    loadDepartments();
  }, []);

  const filterColumns = departmentColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({ key: col.key as string, label: col.label as string }));

  const handleCreateDepartment = () => {
    setDrawerMode("create");
    setSelectedDepartment(null);
    setFormData(null);
    setOpenDrawer(true);
  };

  const handleEditDepartment = async (department: Department) => {
    try {
      await checkDepartmentEditable(department.id);
      setDrawerMode("edit");
      setSelectedDepartment(department);
      setOpenDrawer(true);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.detail || "Something went wrong");
      setErrorPopup(true);
    }
  };

  const handlePrintClick = () => {
    openPrintForm("department", {
      title: "Departments",
      columns: filterColumns,
      rows: filteredData,
    });
  };

  const handlePrintRow = (row: Department) => {
    openPrintForm("department", {
      title: "Department",
      columns: filterColumns,
      rows: [row],
    });
  };

  const handleSubmit = async () => {
    try {
      const payload = {
        name: formData?.name || "",
        code: formData?.code || "",
        description: formData?.description || "",
      };

      if (drawerMode === "create") {
        await createDepartment(payload);
      } else {
        if (!selectedDepartment) return;
        await updateDepartment(selectedDepartment.id, payload);
      }

      loadDepartments();
      setOpenDrawer(false);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.detail || "Something went wrong");
      setErrorPopup(true);
    }
  };

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="department" />

        <MineWhiteBody>
          <BillingHeaderCard
            type="department"
            onCreateClick={handleCreateDepartment}
            onPrintClick={handlePrintClick}
          />

          <SearchAndNavigateRow
            columns={filterColumns}
            onFilter={(filters) => applyFilter(filters)}
          />

          <div className="p-4">
            <NormalTable<Department>
              columns={departmentColumns}
              data={filteredData}
              pagination
              actions={{ edit: true, print: true }}
              onActionClick={(type, row) => {
                if (type === "edit") handleEditDepartment(row);
                if (type === "print") handlePrintRow(row);
              }}
            />
          </div>
        </MineWhiteBody>
      </div>

      <RightDrawer
        open={openDrawer}
        onClose={() => setOpenDrawer(false)}
        title={
          drawerMode === "create" ? "Create Department" : "Edit Department"
        }
        submitLabel={drawerMode === "create" ? "CREATE" : "UPDATE"}
        onSubmit={handleSubmit}
      >
        <DepartmentForm
          mode={drawerMode}
          initialData={selectedDepartment}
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
