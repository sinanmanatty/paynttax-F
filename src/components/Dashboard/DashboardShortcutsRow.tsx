import React from "react";
import { useNavigate } from "react-router-dom";
import {
  Package,
  ShoppingCart,
  Receipt,
  RotateCcw,
  Undo2,
  Users,
  FileText,
  Boxes,
  SlidersHorizontal,
  PlusCircle,
  FileSpreadsheet,
  ClipboardList,
  Truck,
  FileCheck,
  Wrench,
  Clock,
  WalletCards,
  UserCheck,
  Building,
  Layers,
  Barcode,
  Tag,
  BookOpen,
  Percent,
  Landmark,
  GitBranch,
  Contact,
  MapPin,
  ArrowUpRight,
  ArrowDownLeft,
  BookMarked,
  Repeat,
  CheckCheck,
  CalendarCheck,
  Coins,
  BarChart2,
  TrendingUp,
  PieChart,
  Scale,
  Activity,
  Calendar,
  Banknote,
  LayoutGrid,
  Printer,
  Scan,
  Plus,
} from "lucide-react";
import {
  useDashboardShortcuts,
  type DashboardShortcutItem,
} from "../../services/dashboardShortcutsService";

const ICON_MAP: Record<string, React.ElementType> = {
  Package,
  ShoppingCart,
  Receipt,
  RotateCcw,
  Undo2,
  Users,
  FileText,
  Boxes,
  SlidersHorizontal,
  PlusCircle,
  FileSpreadsheet,
  ClipboardList,
  Truck,
  FileCheck,
  Wrench,
  Clock,
  WalletCards,
  UserCheck,
  Building,
  Layers,
  Barcode,
  Tag,
  BookOpen,
  Percent,
  Landmark,
  GitBranch,
  Contact,
  MapPin,
  ArrowUpRight,
  ArrowDownLeft,
  BookMarked,
  Repeat,
  CheckCheck,
  CalendarCheck,
  Coins,
  BarChart2,
  TrendingUp,
  PieChart,
  Scale,
  Activity,
  Calendar,
  Banknote,
  LayoutGrid,
  Printer,
  Scan,
};

export default function DashboardShortcutsRow({
  onAction,
}: {
  onAction?: (action: string) => void;
}) {
  const navigate = useNavigate();
  const shortcuts = useDashboardShortcuts();

  const handleShortcutClick = (shortcut: DashboardShortcutItem) => {
    if (onAction) {
      onAction(shortcut.title);
    }
    navigate(shortcut.path);
  };

  return (
    <div
      className="mb-4 flex flex-wrap items-center gap-3"
      role="region"
      aria-label="Dashboard Shortcuts"
    >
      {shortcuts.map((shortcut) => {
        const Icon = ICON_MAP[shortcut.iconName] || Package;
        const isPos = shortcut.id === "pos" || shortcut.color === "emerald";

        return (
          <button
            key={shortcut.id}
            type="button"
            onClick={() => handleShortcutClick(shortcut)}
            className={`inline-flex h-[52px] items-center gap-2.5 rounded-lg px-5 text-sm font-semibold shadow-sm transition-all duration-150 active:scale-[0.98] ${
              isPos
                ? "bg-emerald-600 text-white hover:bg-emerald-700 hover:shadow-md"
                : "bg-[#0146AD] text-white hover:bg-[#003f98] hover:shadow-md"
            }`}
          >
            <Icon size={22} className="shrink-0" />
            <span className="whitespace-nowrap">{shortcut.title}</span>
          </button>
        );
      })}

      {/* Add Page Button */}
      <button
        type="button"
        onClick={() => navigate("/settings/dashboard-shortcuts")}
        className="inline-flex h-[38px] items-center gap-1.5 rounded-lg border-2 border-dashed border-[#0146AD] bg-white px-3.5 text-xs font-semibold text-[#0146AD] shadow-xs transition-all duration-150 hover:bg-blue-50/80 active:scale-[0.98]"
        aria-label="+ Add Page"
      >
        <Plus size={16} className="shrink-0" />
        <span className="whitespace-nowrap">+ Add Page</span>
      </button>
    </div>
  );
}
