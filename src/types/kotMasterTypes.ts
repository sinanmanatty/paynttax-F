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
  branch_id?: number | null;
  branch_name?: string | null;
}

export interface OrderType {
  id: number;
  admin_id: number;
  name: string;
  local_name?: string | null;
  order_mode: "Dine In" | "Takeaway" | "Delivery" | "Online";
}

export interface Kitchen {
  id: number;
  admin_id: number;
  name: string;
  local_name?: string | null;
  category?: string | null;
  branch_id?: number | null;
  branch_name?: string | null;
}

export interface PreparationMessage {
  id: number;
  admin_id: number;
  message: string;
}
