import type { Column } from "../NormalTable";
import type {
  Floor,
  Section,
  DiningTable,
  Chair,
  OrderType,
  Kitchen,
  PreparationMessage,
} from "../../../types/kotMasterTypes";

function EmptyText() {
  return <span className="text-gray-300 text-xs">—</span>;
}

function TableStatusBadge({ status }: { status?: string | null }) {
  const normalized = String(status || "available").toLowerCase();

  const styles: Record<string, string> = {
    available: "bg-emerald-50 text-emerald-700 border-emerald-100",
    occupied: "bg-amber-50 text-amber-700 border-amber-100",
    reserved: "bg-blue-50 text-blue-700 border-blue-100",
    inactive: "bg-red-50 text-red-700 border-red-100",
  };

  return (
    <span
      className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold capitalize ${
        styles[normalized] || "bg-slate-100 text-slate-700 border-slate-200"
      }`}
    >
      {normalized}
    </span>
  );
}

// =====================================================================
// FLOOR
// =====================================================================
export const floorColumns: Column<Floor>[] = [
  { key: "name", label: "NAME" },
  {
    key: "local_name",
    label: "LOCAL NAME",
    render: (row) => row.local_name || <EmptyText />,
  },
];

// =====================================================================
// SECTION
// =====================================================================
export const sectionColumns: Column<Section>[] = [
  { key: "name", label: "NAME" },
  {
    key: "floor_name",
    label: "FLOOR",
    render: (row) => row.floor_name || <EmptyText />,
  },
  {
    key: "local_name",
    label: "LOCAL NAME",
    render: (row) => row.local_name || <EmptyText />,
  },
];

// =====================================================================
// TABLE
// =====================================================================
export const tableColumns: Column<DiningTable>[] = [
  { key: "name", label: "NAME" },
  {
    key: "floor_name",
    label: "FLOOR",
    render: (row) => row.floor_name || <EmptyText />,
  },
  {
    key: "section_name",
    label: "SECTION",
    render: (row) => row.section_name || <EmptyText />,
  },
  {
    key: "number_of_chairs",
    label: "CHAIRS",
    render: (row) => row.number_of_chairs ?? 0,
  },
  {
    key: "status",
    label: "STATUS",
    render: (row) => <TableStatusBadge status={row.status} />,
  },
];

// =====================================================================
// CHAIR
// =====================================================================
export const chairColumns: Column<Chair>[] = [
  { key: "name", label: "NAME" },
  {
    key: "floor_name",
    label: "FLOOR",
    render: (row) => row.floor_name || <EmptyText />,
  },
  {
    key: "section_name",
    label: "SECTION",
    render: (row) => row.section_name || <EmptyText />,
  },
  {
    key: "table_name",
    label: "TABLE",
    render: (row) => row.table_name || <EmptyText />,
  },
];

// =====================================================================
// ORDER TYPE
// =====================================================================
export const orderTypeColumns: Column<OrderType>[] = [
  { key: "name", label: "NAME" },
];

// =====================================================================
// KITCHEN
// =====================================================================
export const kitchenColumns: Column<Kitchen>[] = [
  { key: "name", label: "NAME" },
  {
    key: "category",
    label: "CATEGORY",
    render: (row) => row.category || <EmptyText />,
  },
  {
    key: "printer_name",
    label: "PRINTER",
    render: (row) => row.printer_name || <EmptyText />,
  },
  {
    key: "order_type_name",
    label: "ORDER TYPE",
    render: (row) => row.order_type_name || <EmptyText />,
  },
];

// =====================================================================
// PREPARATION MESSAGE
// =====================================================================
export const preparationMessageColumns: Column<PreparationMessage>[] = [
  { key: "message", label: "MESSAGE" },
];