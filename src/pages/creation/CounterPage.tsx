import { useEffect, useState } from "react";
import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import RightDrawer from "../../components/common/RightDrawer";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";
import CounterForm from "../../components/creation/CounterForm";
import { counterColumns } from "../../components/creation/counterColumns";
import {
  getCounters,
  createCounter,
  updateCounter,
  checkCounterEditable,
} from "../../services/creations/counterService";
import { useTableFilter } from "../../components/hooks/useTableFilter";
import { usePrintModal } from "../../context/PrintModalContext";
import { getResponseList } from "../../utils/apiResponse";
import type { Counter } from "../../types/creationTable";

export default function CounterPage() {
  const [counters, setCounters] = useState<Counter[]>([]);
  const [openDrawer, setOpenDrawer] = useState(false);
  const [drawerMode, setDrawerMode] = useState<"create" | "edit">("create");
  const [selectedCounter, setSelectedCounter] = useState<Counter | null>(null);
  const [formData, setFormData] = useState<any>(null);
  const [errorPopup, setErrorPopup] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const { openPrintForm } = usePrintModal();
  const { filteredData, applyFilter } = useTableFilter(counters);

  const loadCounters = async () => {
    try {
      const res = await getCounters();
      setCounters(getResponseList<Counter>(res));
    } catch (err) {
      console.log(err);
      setCounters([]);
    }
  };

  useEffect(() => {
    loadCounters();
  }, []);

  const filterColumns = counterColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({ key: col.key as string, label: col.label as string }));

  const handleCreateCounter = () => {
    setDrawerMode("create");
    setSelectedCounter(null);
    setFormData(null);
    setOpenDrawer(true);
  };

  const handleEditCounter = async (counter: Counter) => {
    try {
      await checkCounterEditable(counter.id);
      setDrawerMode("edit");
      setSelectedCounter(counter);
      setOpenDrawer(true);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.detail || "Something went wrong");
      setErrorPopup(true);
    }
  };

  const handlePrintClick = () => {
    openPrintForm("counter", {
      title: "Counters",
      columns: filterColumns,
      rows: filteredData,
    });
  };

  const handlePrintRow = (row: Counter) => {
    openPrintForm("counter", {
      title: "Counter",
      columns: filterColumns,
      rows: [row],
    });
  };

  const handleSubmit = async () => {
    try {
      const payload = {
        name: formData?.name || "",
        local_name: formData?.local_name || "",
        display_order: formData?.display_order ?? 1,
      };

      if (drawerMode === "create") {
        await createCounter(payload);
      } else {
        if (!selectedCounter) return;
        await updateCounter(selectedCounter.id, payload);
      }

      loadCounters();
      setOpenDrawer(false);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.detail || "Something went wrong");
      setErrorPopup(true);
    }
  };

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="counter" />

        <MineWhiteBody>
          <BillingHeaderCard
            type="counter"
            onCreateClick={handleCreateCounter}
            onPrintClick={handlePrintClick}
          />

          <SearchAndNavigateRow
            columns={filterColumns}
            onFilter={(filters) => applyFilter(filters)}
          />

          <div className="p-4">
            <NormalTable<Counter>
              columns={counterColumns}
              data={filteredData}
              pagination
              actions={{ edit: true, print: true }}
              onActionClick={(type, row) => {
                if (type === "edit") handleEditCounter(row);
                if (type === "print") handlePrintRow(row);
              }}
            />
          </div>
        </MineWhiteBody>
      </div>

      <RightDrawer
        open={openDrawer}
        onClose={() => setOpenDrawer(false)}
        title={drawerMode === "create" ? "Create Counter" : "Edit Counter"}
        submitLabel={drawerMode === "create" ? "CREATE" : "UPDATE"}
        onSubmit={handleSubmit}
      >
        <CounterForm
          mode={drawerMode}
          initialData={selectedCounter}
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
