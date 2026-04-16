import type { LucideIcon } from "lucide-react";

export interface SidebarItem {
  name: string;
  icon: LucideIcon;
  path: string;
 children?: { name: string; path: string }[];
}