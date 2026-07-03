import type { Column } from "../../Billing/NormalTable";
import type {
  Floor,
  Section,
  DiningTable,
  Chair,
  OrderType,
  Kitchen,
  PreparationMessage,
} from "../../../types/kotMasterTypes";

// =====================================================================
// FLOOR
// =====================================================================
export const floorColumns: Column<Floor>[] = [
  { key: "name", label: "NAME" },
  {
    key: "local_name",
    label: "LOCAL NAME",
    render: (row) => row.local_name || <span className="text-gray-300 text-xs">—</span>,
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
    render: (row) => row.floor_name || <span className="text-gray-300 text-xs">—</span>,
  },
  {
    key: "local_name",
    label: "LOCAL NAME",
    render: (row) => row.local_name || <span className="text-gray-300 text-xs">—</span>,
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
    render: (row) => row.floor_name || <span className="text-gray-300 text-xs">—</span>,
  },
  {
    key: "section_name",
    label: "SECTION",
    render: (row) => row.section_name || <span className="text-gray-300 text-xs">—</span>,
  },
  { key: "number_of_chairs", label: "CHAIRS" },
];

// =====================================================================
// CHAIR
// =====================================================================
export const chairColumns: Column<Chair>[] = [
  { key: "name", label: "NAME" },
  {
    key: "floor_name",
    label: "FLOOR",
    render: (row) => row.floor_name || <span className="text-gray-300 text-xs">—</span>,
  },
  {
    key: "section_name",
    label: "SECTION",
    render: (row) => row.section_name || <span className="text-gray-300 text-xs">—</span>,
  },
  {
    key: "table_name",
    label: "TABLE",
    render: (row) => row.table_name || <span className="text-gray-300 text-xs">—</span>,
  },
];

// =====================================================================
// ORDER TYPE
// =====================================================================
export const orderTypeColumns: Column<OrderType>[] = [
  { key: "name", label: "NAME" },
  {
    key: "order_mode",
    label: "ORDER MODE",
    render: (row) => (
      <span className="bg-blue-100 text-blue-600 px-2 py-1 rounded text-xs">
        {row.order_mode}
      </span>
    ),
  },
];

// =====================================================================
// KITCHEN
// =====================================================================
export const kitchenColumns: Column<Kitchen>[] = [
  { key: "name", label: "NAME" },
  {
    key: "category",
    label: "CATEGORY",
    render: (row) => row.category || <span className="text-gray-300 text-xs">—</span>,
  },
  {
    key: "printer_name",
    label: "PRINTER",
    render: (row) => row.printer_name || <span className="text-gray-300 text-xs">—</span>,
  },
  {
    key: "order_type_name",
    label: "ORDER TYPE",
    render: (row) => row.order_type_name || <span className="text-gray-300 text-xs">—</span>,
  },
];

// =====================================================================
// PREPARATION MESSAGE
// =====================================================================
export const preparationMessageColumns: Column<PreparationMessage>[] = [
  { key: "message", label: "MESSAGE" },
];
