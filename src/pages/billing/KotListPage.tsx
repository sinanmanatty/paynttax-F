import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable, { type Column } from "../../components/Billing/NormalTable";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";
import { useTableFilter } from "../../components/hooks/useTableFilter";
import { usePrintModal } from "../../context/PrintModalContext";
import { getKots, cancelKot } from "../../services/creations/kotMasterService";

interface KotRow {
  id: number;
  kot_no: string;
  kot_date: string;
  status: string;
  table_no?: string | null;
  branch_name?: string | null;
  grand_total: number;
}

const kotColumns: Column<KotRow>[] = [
  { key: "kot_no", label: "KOT NO." },
  {
    key: "kot_date",
    label: "DATE",
    render: (row) => new Date(row.kot_date).toLocaleString(),
  },
  {
    key: "status",
    label: "STATUS",
    render: (row) => (
      <span
        className={
          row.status === "cancelled"
            ? "bg-red-100 text-red-600 px-2 py-1 rounded text-xs"
            : "bg-green-100 text-green-600 px-2 py-1 rounded text-xs"
        }
      >
        {row.status}
      </span>
    ),
  },
  {
    key: "table_no",
    label: "TABLE",
    render: (row) => row.table_no || <span className="text-gray-300 text-xs">—</span>,
  },
  { key: "grand_total", label: "NET AMOUNT" },
];

export default function KOTListPage() {
  const navigate = useNavigate();
  const [rows, setRows] = useState<KotRow[]>([]);
  const [includeCancelled, setIncludeCancelled] = useState(true);
  const [errorPopup, setErrorPopup] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const { openPrintForm } = usePrintModal();
  const { filteredData, applyFilter } = useTableFilter(
    includeCancelled ? rows : rows.filter((r) => r.status !== "cancelled")
  );

  const loadKots = async () => {
    try {
      const res = await getKots();
      setRows(res.data.data);
    } catch (err) {
      console.log(err);
    }
  };

  useEffect(() => {
    loadKots();
  }, []);

  const filterColumns = kotColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({ key: col.key as string, label: col.label as string }));

  const handleCreate = () => navigate("/billing/kot/new");

  const handlePrintClick = () => {
    openPrintForm("kot", {
      title: "KOT List",
      columns: filterColumns,
      rows: filteredData,
    });
  };

  const handleCancel = async (row: KotRow) => {
    try {
      await cancelKot(row.id);
      loadKots();
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.detail || "Something went wrong");
      setErrorPopup(true);
    }
  };

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="kot" />

        <MineWhiteBody>
          <BillingHeaderCard
            type="kot"
            onCreateClick={handleCreate}
            onPrintClick={handlePrintClick}
          />

          <div className="flex items-center gap-2 px-4 pt-2 text-xs">
            <input
              type="checkbox"
              checked={includeCancelled}
              onChange={(e) => setIncludeCancelled(e.target.checked)}
            />
            <label>Include cancelled</label>
          </div>

          <SearchAndNavigateRow
            columns={filterColumns}
            onFilter={(filters) => applyFilter(filters)}
          />

          <div className="p-4">
            <NormalTable<KotRow>
              columns={kotColumns}
              data={filteredData}
              pagination
              actions={{ edit: true,  }}   // use "edit" as the view/detail trigger
              onActionClick={(type, row) => {
                if (type === "edit") navigate(`/billing/kot/${row.id}`);
                if (type === "cancel") handleCancel(row);
              }}
            />
          </div>
        </MineWhiteBody>
      </div>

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
