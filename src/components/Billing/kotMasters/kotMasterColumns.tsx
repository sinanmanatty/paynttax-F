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