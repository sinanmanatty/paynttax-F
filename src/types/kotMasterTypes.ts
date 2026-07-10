export interface Floor {
  id: number;
  admin_id: number;
  name: string;
  local_name?: string | null;
}

export interface Section {
  id: number;
  admin_id: number;
  name: string;
  local_name?: string | null;
  floor_id?: number | null;
  floor_name?: string | null;
}

export interface DiningTable {
  id: number;
  admin_id: number;
  name: string;
  local_name?: string | null;
  floor_id?: number | null;
  section_id?: number | null;
  number_of_chairs: number;
  floor_name?: string | null;
  section_name?: string | null;

  // available | occupied | reserved | inactive
  status?: "available" | "occupied" | "reserved" | "inactive" | string | null;
}

export interface Chair {
  id: number;
  admin_id: number;
  name: string;
  local_name?: string | null;
  floor_id?: number | null;
  section_id?: number | null;
  table_id?: number | null;
  floor_name?: string | null;
  section_name?: string | null;
  table_name?: string | null;
}

export interface OrderType {
  id: number;
  admin_id: number;
  name: string;
  local_name?: string | null;
  order_mode: "Dine In" | "Takeaway" | "Online";
}

export interface Kitchen {
  id: number;
  admin_id: number;
  name: string;
  local_name?: string | null;
  category?: string | null;
  printer_name?: string | null;
  printer_address?: string | null;
  order_type_id?: number | null;
  order_type_name?: string | null;
}

export interface PreparationMessage {
  id: number;
  admin_id: number;
  message: string;
}