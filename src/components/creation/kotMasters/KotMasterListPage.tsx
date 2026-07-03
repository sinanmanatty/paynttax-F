import { useEffect, useState } from "react";
import Layout from "../../layout/Layout";
import Breadcrumb from "../../common/Breadcrumb";
import BillingHeaderCard from "../../Billing/BillingHeaderCard";
import MineWhiteBody from "../../common/mineWhiteBody";
import SearchAndNavigateRow from "../../Billing/SearchAndNavigateRow";
import NormalTable, { type Column } from "../../Billing/NormalTable";
import RightDrawer from "../../common/RightDrawer";
import DeleteConfirmPopup from "../../common/DeleteConfirmPopup";
import { useTableFilter } from "../../hooks/useTableFilter";
import { usePrintModal } from "../../../context/PrintModalContext";

interface KotMasterListPageProps<T> {
  breadcrumbType: string;
  entityLabel: string;               // "Floor" | "Section" | "Table" ...
  columns: Column<T>[];
  getAll: () => Promise<any>;
  create: (data: any) => Promise<any>;
  update: (id: number, data: any) => Promise<any>;
  checkEditable: (id: number) => Promise<any>;
  FormComponent: React.ComponentType<{
    mode: "create" | "edit";
    initialData?: any;
    setFormData: (data: any) => void;
  }>;
  buildPayload: (formData: any) => any;
  emptyPayload?: any;
}

export default function KotMasterListPage<T extends { id: number }>({
  breadcrumbType,
  entityLabel,
  columns,
  getAll,
  create,
  update,
  checkEditable,
  FormComponent,
  buildPayload,
}: KotMasterListPageProps<T>) {
  const [rows, setRows] = useState<T[]>([]);
  const [openDrawer, setOpenDrawer] = useState(false);
  const [drawerMode, setDrawerMode] = useState<"create" | "edit">("create");
  const [selectedRow, setSelectedRow] = useState<T | null>(null);
  const [formData, setFormData] = useState<any>(null);
  const [errorPopup, setErrorPopup] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const { openPrintForm } = usePrintModal();
  const { filteredData, applyFilter } = useTableFilter(rows);

  const loadRows = async () => {
    try {
      const res = await getAll();
      setRows(res.data.data);
    } catch (err) {
      console.log(err);
    }
  };

  useEffect(() => {
    loadRows();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filterColumns = columns
    .filter((col) => col.key && col.label)
    .map((col) => ({ key: col.key as string, label: col.label as string }));

  const handleCreate = () => {
    setDrawerMode("create");
    setSelectedRow(null);
    setFormData(null);
    setOpenDrawer(true);
  };

  const handleEdit = async (row: T) => {
    try {
      await checkEditable(row.id);
      setDrawerMode("edit");
      setSelectedRow(row);
      setOpenDrawer(true);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.detail || "Something went wrong");
      setErrorPopup(true);
    }
  };

  const handlePrintClick = () => {
    openPrintForm(breadcrumbType, {
      title: `${entityLabel}s`,
      columns: filterColumns,
      rows: filteredData,
    });
  };

  const handlePrintRow = (row: T) => {
    openPrintForm(breadcrumbType, {
      title: entityLabel,
      columns: filterColumns,
      rows: [row],
    });
  };

  const handleSubmit = async () => {
    try {
      const payload = buildPayload(formData || {});

      if (drawerMode === "create") {
        await create(payload);
      } else {
        if (!selectedRow) return;
        await update(selectedRow.id, payload);
      }

      loadRows();
      setOpenDrawer(false);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.detail || "Something went wrong");
      setErrorPopup(true);
    }
  };

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type={breadcrumbType} />

        <MineWhiteBody>
          <BillingHeaderCard
            type={breadcrumbType}
            onCreateClick={handleCreate}
            onPrintClick={handlePrintClick}
          />

          <SearchAndNavigateRow
            columns={filterColumns}
            onFilter={(filters) => applyFilter(filters)}
          />

          <div className="p-4">
            <NormalTable<T>
              columns={columns}
              data={filteredData}
              pagination
              actions={{ edit: true, print: true }}
              onActionClick={(type, row) => {
                if (type === "edit") handleEdit(row);
                if (type === "print") handlePrintRow(row);
              }}
            />
          </div>
        </MineWhiteBody>
      </div>

      <RightDrawer
        open={openDrawer}
        onClose={() => setOpenDrawer(false)}
        title={drawerMode === "create" ? `Create ${entityLabel}` : `Edit ${entityLabel}`}
        submitLabel={drawerMode === "create" ? "CREATE" : "UPDATE"}
        onSubmit={handleSubmit}
      >
        <FormComponent
          mode={drawerMode}
          initialData={selectedRow}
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
