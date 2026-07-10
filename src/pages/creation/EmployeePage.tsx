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
import EmployeeForm from "../../components/creation/employeeForm";
import { employeeColumns } from "../../components/creation/employeeColumns";
import {
  getEmployees,
  createEmployee,
  updateEmployee,
  checkEmployeeEditable,
  getEmployeeSummary,
} from "../../services/creations/employeeService";
import { useTableFilter } from "../../components/hooks/useTableFilter";
import { usePrintModal } from "../../context/PrintModalContext";
import { getResponseList, getResponseObject } from "../../utils/apiResponse";
import type { Employee } from "../../types/creationTable";

export default function EmployeePage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [openDrawer, setOpenDrawer] = useState(false);
  const [drawerMode, setDrawerMode] = useState<"create" | "edit">("create");
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(
    null,
  );
  const [formData, setFormData] = useState<any>(null);
  const [errorPopup, setErrorPopup] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [summary, setSummary] = useState<
    { total_employees: number } | undefined
  >();

  const { openPrintForm } = usePrintModal();
  const { filteredData, applyFilter } = useTableFilter(employees);

  const loadEmployees = async () => {
    try {
      const res = await getEmployees();
      setEmployees(getResponseList<Employee>(res));
    } catch (err) {
      console.log(err);
      setEmployees([]);
    }
  };

  const loadSummary = async () => {
    try {
      const res = await getEmployeeSummary();
      setSummary(getResponseObject(res, { total_employees: 0 }));
    } catch (err) {
      console.log(err);
    }
  };

  useEffect(() => {
    loadEmployees();
    loadSummary();
  }, []);

  const filterColumns = employeeColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({ key: col.key as string, label: col.label as string }));

  const handleCreateEmployee = () => {
    setDrawerMode("create");
    setSelectedEmployee(null);
    setFormData(null);
    setOpenDrawer(true);
  };

  const handleEditEmployee = async (employee: Employee) => {
    try {
      await checkEmployeeEditable(employee.id);
      setDrawerMode("edit");
      setSelectedEmployee(employee);
      setOpenDrawer(true);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.detail || "Something went wrong");
      setErrorPopup(true);
    }
  };

  const handlePrintEmployees = () => {
    openPrintForm("employee", {
      title: "Employees",
      columns: filterColumns,
      rows: filteredData,
    });
  };

  const handlePrintRow = (row: Employee) => {
    openPrintForm("employee", {
      title: "Employee",
      columns: filterColumns,
      rows: [row],
    });
  };

  const handleSubmit = async () => {
    try {
      const payload = {
        code: formData?.code || "",
        name: formData?.name || "",
        local_name: formData?.local_name || "",
        mobile: formData?.mobile || "",
        email: formData?.email || "",
        address: formData?.address || "",
      };

      if (drawerMode === "create") {
        await createEmployee(payload);
      } else {
        if (!selectedEmployee) return;
        await updateEmployee(selectedEmployee.id, payload);
      }

      loadEmployees();
      loadSummary();
      setOpenDrawer(false);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.detail || "Something went wrong");
      setErrorPopup(true);
    }
  };

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="employee" />

        <MineWhiteBody>
          <BillingHeaderCard
            type="employee"
            onCreateClick={handleCreateEmployee}
            onPrintClick={handlePrintEmployees}
          />

          <div className="border-b border-gray-200 p-4">
            <CreditSummaryCards type="employee" summary={summary} />
          </div>

          <SearchAndNavigateRow
            columns={filterColumns}
            onFilter={(filters) => applyFilter(filters)}
          />

          <div className="space-y-4 p-4">
            <NormalTable<Employee>
              columns={employeeColumns}
              data={filteredData}
              pagination
              actions={{ edit: true, print: true }}
              onActionClick={(type, row) => {
                if (type === "edit") handleEditEmployee(row);
                if (type === "print") handlePrintRow(row);
              }}
            />
          </div>
        </MineWhiteBody>
      </div>

      <RightDrawer
        open={openDrawer}
        onClose={() => setOpenDrawer(false)}
        title={drawerMode === "create" ? "Create Employee" : "Edit Employee"}
        submitLabel={drawerMode === "create" ? "CREATE" : "UPDATE"}
        onSubmit={handleSubmit}
      >
        <EmployeeForm
          mode={drawerMode}
          initialData={selectedEmployee}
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
