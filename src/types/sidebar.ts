export type SidebarItem = {
  name: string;
  path: string;
  icon?: any;
  permission?: string;
  // Any one of these also shows the item.
  anyPermission?: string[];
  // Admin.business_category values this item is restricted to (e.g.
  // ["RESTAURANT", "CAFE"] on KOT nav) -- gate is enforced in
  // Sidebar.tsx's filterMenu alongside the permission check, even under
  // the permissions.includes("ALL") bypass. Omit for category-agnostic
  // items. See project_kot_category_leak_2026_09_09.md.
  requiresCategory?: string[];
  // The reverse: business categories this item is hidden for (retail counters in a restaurant).
  hiddenForCategories?: string[];
  // Shown regardless of permissions (e.g. the company admin's Plan & Billing).
  alwaysVisible?: boolean;
  children?: SidebarItem[];
};
