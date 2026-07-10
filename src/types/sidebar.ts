export type SidebarItem = {
  name: string;
  path: string;
  icon?: any;
  permission?: string;
  children?: SidebarItem[];
};
