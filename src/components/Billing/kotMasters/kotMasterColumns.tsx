import type { Column } from "../NormalTable";
import type {
  Floor,
  Section,
  DiningTable,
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
];

// =====================================================================
// PREPARATION MESSAGE
// =====================================================================
export const preparationMessageColumns: Column<PreparationMessage>[] = [
  { key: "message", label: "MESSAGE" },
];
