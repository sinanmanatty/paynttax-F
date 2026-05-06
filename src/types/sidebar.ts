export type SidebarItem = {
  name: string;
  path: string;
  icon?: any;
  children?: SidebarItem[]; // ✅ FIX (IMPORTANT)
};