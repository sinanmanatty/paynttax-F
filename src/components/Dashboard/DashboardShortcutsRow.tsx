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
  Shirt,
  Monitor,
  Utensils,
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
  Shirt,
  Monitor,
  Utensils,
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
    // Phones get one swipeable row of round icons (max-md: classes only);
    // tablet and desktop keep the buttons as they were.
    <div
      className="mb-4 flex flex-wrap items-center gap-3 max-md:mb-3 max-md:flex-nowrap max-md:items-start max-md:gap-0 max-md:overflow-x-auto max-md:rounded-xl max-md:bg-white max-md:px-1 max-md:py-3 max-md:shadow-sm max-md:[scrollbar-width:none]"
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
            className={`inline-flex h-[52px] items-center gap-2.5 rounded-lg px-5 text-sm font-semibold shadow-sm transition-all duration-150 active:scale-[0.98] max-md:h-auto max-md:w-[22.2%] max-md:max-w-24 max-md:shrink-0 max-md:flex-col max-md:gap-1.5 max-md:bg-transparent max-md:px-0.5 max-md:text-[11.5px] max-md:font-medium max-md:text-slate-800 max-md:shadow-none max-md:hover:bg-transparent max-md:hover:shadow-none ${
              isPos
                ? "bg-emerald-600 text-white hover:bg-emerald-700 hover:shadow-md"
                : "bg-[#0146AD] text-white hover:bg-[#003f98] hover:shadow-md"
            }`}
          >
            <span
              className={`contents max-md:flex max-md:h-12 max-md:w-12 max-md:items-center max-md:justify-center max-md:rounded-full ${
                isPos ? "max-md:bg-emerald-600 max-md:text-white" : "max-md:bg-blue-50 max-md:text-[#0146AD]"
              }`}
            >
              <Icon size={22} className="shrink-0" />
            </span>
            <span className="whitespace-nowrap max-md:whitespace-normal max-md:break-words max-md:text-center max-md:leading-tight">
              {shortcut.title}
            </span>
          </button>
        );
      })}
    </div>
  );
}
