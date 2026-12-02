import { useState, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  GripVertical,
  Trash2,
  Plus,
  ArrowUp,
  ArrowDown,
  RotateCcw,
  Check,
  Search,
  Sparkles,
  Info,
  Package,
  ShoppingCart,
  Receipt,
  RotateCcw as RotateCcwIcon,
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
} from "lucide-react";
import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import { useAuthStore } from "../../store/authStore";
import { hasPermission } from "../../utils/permissionAliases";
import { getTenantId } from "../../utils/tenant";
import {
  ALL_AVAILABLE_PAGES,
  isShortcutForCategory,
  loadUserShortcuts,
  saveUserShortcuts,
  resetUserShortcuts,
  type DashboardShortcutItem,
} from "../../services/dashboardShortcutsService";

const ICON_MAP: Record<string, React.ElementType> = {
  Package,
  ShoppingCart,
  Receipt,
  RotateCcw: RotateCcwIcon,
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
};

export default function DashboardShortcutsPage() {
  const navigate = useNavigate();
  const role = useAuthStore((state) => state.role);
  const userId = useAuthStore((state) => state.userId);
  const permissions = useAuthStore((state) => state.permissions) || [];
  const businessCategory = useAuthStore((state) => state.businessCategory);
  const tenantId = getTenantId();

  const [selectedShortcuts, setSelectedShortcuts] = useState<DashboardShortcutItem[]>(
    () => loadUserShortcuts(role, userId, tenantId, businessCategory),
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedGroup, setSelectedGroup] = useState<string>("All");
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Filter available pages by user permissions
  const authorizedAvailablePages = useMemo(() => {
    return ALL_AVAILABLE_PAGES.filter((page) => {
      if (!isShortcutForCategory(page, businessCategory, role)) return false;
      if (!page.permission) return true;
      return permissions.includes("ALL") || hasPermission(permissions, page.permission);
    });
  }, [permissions, businessCategory, role]);

  // Filter available pages by search and group
  const filteredPages = useMemo(() => {
    return authorizedAvailablePages.filter((page) => {
      const matchesGroup =
        selectedGroup === "All" || page.group === selectedGroup;
      const matchesSearch =
        searchQuery.trim() === "" ||
        page.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        page.group.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (page.description &&
          page.description.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchesGroup && matchesSearch;
    });
  }, [authorizedAvailablePages, selectedGroup, searchQuery]);

  const activeIds = useMemo(
    () => new Set(selectedShortcuts.map((s) => s.id)),
    [selectedShortcuts],
  );

  // Reordering handlers
  const handleMoveUp = (index: number) => {
    if (index === 0) return;
    const next = [...selectedShortcuts];
    const temp = next[index - 1];
    next[index - 1] = next[index];
    next[index] = temp;
    setSelectedShortcuts(next);
  };

  const handleMoveDown = (index: number) => {
    if (index === selectedShortcuts.length - 1) return;
    const next = [...selectedShortcuts];
    const temp = next[index + 1];
    next[index + 1] = next[index];
    next[index] = temp;
    setSelectedShortcuts(next);
  };

  const handleRemove = (id: string) => {
    setSelectedShortcuts((prev) => prev.filter((item) => item.id !== id));
  };

  const handleAdd = (page: DashboardShortcutItem) => {
    if (activeIds.has(page.id)) return;
    setSelectedShortcuts((prev) => [...prev, page]);
  };

  // Drag and Drop
  const handleDragStart = (index: number) => {
    setDraggedIndex(index);
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === index) return;

    const next = [...selectedShortcuts];
    const item = next.splice(draggedIndex, 1)[0];
    next.splice(index, 0, item);
    setDraggedIndex(index);
    setSelectedShortcuts(next);
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
  };

  // Save / Reset
  const handleSave = () => {
    saveUserShortcuts(role, userId, selectedShortcuts, tenantId);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 3000);
  };

  const handleResetDefaults = () => {
    const defaults = resetUserShortcuts(role, userId, tenantId, businessCategory);
    setSelectedShortcuts(defaults);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 3000);
  };

  const allGroups = ["All", "Laundry", "Purchase", "Sales", "Inventory", "Accounting", "Reports", "KOT", "Settings"];
  // Only chips that have pages for this business category/user (KOT, Laundry ...).
  const groups = allGroups.filter(
    (g) => g === "All" || authorizedAvailablePages.some((page) => page.group === g),
  );

  return (
    <Layout>
      <div className="space-y-4">
        <Breadcrumb
          type="settings"
          label="Dashboard Shortcuts"
          parent={{ label: "Settings", path: "/settings/general" }}
        />

        <MineWhiteBody>
          {/* Top Banner / Title */}
          <div className="border-b border-gray-200 p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-[#0146AD]">
                    <LayoutGrid size={22} />
                  </div>
                  <div>
                    <h1 className="text-xl font-bold text-slate-900">
                      Dashboard Shortcuts Configuration
                    </h1>
                    <p className="text-xs text-slate-500">
                      Customize which action buttons appear at the top of your dashboard and in what order.
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => navigate("/dashboard")}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
                >
                  View Dashboard
                </button>

                <button
                  type="button"
                  onClick={handleResetDefaults}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
                >
                  <RotateCcw size={14} />
                  Restore Defaults
                </button>

                <button
                  type="button"
                  onClick={handleSave}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0146AD] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#003f98]"
                >
                  <Check size={16} />
                  Save Layout
                </button>
              </div>
            </div>

            {saveSuccess && (
              <div className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800 animate-in fade-in">
                <Check size={16} className="text-emerald-600 shrink-0" />
                <span>Shortcuts layout saved successfully! The dashboard is updated.</span>
              </div>
            )}

            <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-blue-100 bg-blue-50/70 p-3 text-xs text-blue-900">
              <Info size={16} className="mt-0.5 shrink-0 text-[#0146AD]" />
              <div>
                <span className="font-semibold">Local Profile Storage:</span> Preferences are scoped to your user account and saved securely in your browser. Changes update your dashboard immediately without requiring database schema changes.
              </div>
            </div>
          </div>

          {/* Configuration Grid */}
          <div className="grid grid-cols-1 gap-6 p-6 lg:grid-cols-12">
            {/* Left Column: Active Dashboard Shortcuts */}
            <div className="space-y-4 lg:col-span-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Active Dashboard Shortcuts ({selectedShortcuts.length})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Drag items or use the arrows to reorder. First items appear on the left.
                  </p>
                </div>
                <Link
                  to="/dashboard"
                  className="text-xs font-semibold text-[#0146AD] hover:underline"
                >
                  View on Dashboard &rarr;
                </Link>
              </div>

              {selectedShortcuts.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-200 py-12 text-center">
                  <Sparkles size={32} className="text-slate-300 mb-2" />
                  <p className="text-sm font-semibold text-slate-700">No shortcuts selected</p>
                  <p className="text-xs text-slate-500 mt-1 max-w-xs">
                    Select pages from the catalog on the right to add them to your dashboard shortcuts.
                  </p>
                  <button
                    type="button"
                    onClick={handleResetDefaults}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-[#0146AD] px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-[#003f98]"
                  >
                    Load Default Shortcuts
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {selectedShortcuts.map((item, index) => {
                    const Icon = ICON_MAP[item.iconName] || Package;
                    const isPos = item.id === "pos" || item.color === "emerald";

                    return (
                      <div
                        key={item.id}
                        draggable
                        onDragStart={() => handleDragStart(index)}
                        onDragOver={(e) => handleDragOver(e, index)}
                        onDragEnd={handleDragEnd}
                        className={`group flex items-center justify-between rounded-lg border bg-white p-3 shadow-xs transition-all duration-150 ${
                          draggedIndex === index
                            ? "border-blue-500 ring-2 ring-blue-100 opacity-60"
                            : "border-slate-200 hover:border-slate-300"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            className="cursor-grab text-slate-400 hover:text-slate-600 active:cursor-grabbing"
                            title="Drag to reorder"
                          >
                            <GripVertical size={16} />
                          </button>

                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-600">
                            {index + 1}
                          </span>

                          <div
                            className={`flex h-9 w-9 items-center justify-center rounded-md ${
                              isPos
                                ? "bg-emerald-600 text-white"
                                : "bg-[#0146AD] text-white"
                            }`}
                          >
                            <Icon size={18} />
                          </div>

                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-slate-800">
                                {item.title}
                              </span>
                              {isPos && (
                                <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                                  POS Register
                                </span>
                              )}
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                                {item.group}
                              </span>
                            </div>
                            <span className="text-[11px] text-slate-400">
                              {item.path}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={index === 0}
                            onClick={() => handleMoveUp(index)}
                            aria-label={`Move ${item.title} up`}
                            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30 disabled:hover:bg-transparent"
                          >
                            <ArrowUp size={14} />
                          </button>

                          <button
                            type="button"
                            disabled={index === selectedShortcuts.length - 1}
                            onClick={() => handleMoveDown(index)}
                            aria-label={`Move ${item.title} down`}
                            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30 disabled:hover:bg-transparent"
                          >
                            <ArrowDown size={14} />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleRemove(item.id)}
                            aria-label={`Remove ${item.title}`}
                            className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right Column: Available Application Pages Catalog */}
            <div className="space-y-4 lg:col-span-6">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Available Application Pages ({filteredPages.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Browse or search pages you have permission to view. Click Add to include on dashboard.
                </p>
              </div>

              {/* Search Bar */}
              <div className="relative">
                <Search
                  size={16}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search pages by name, module, or description..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-4 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0146AD] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#0146AD]"
                />
              </div>

              {/* Category Filter Pills */}
              <div className="flex flex-wrap gap-1.5">
                {groups.map((group) => (
                  <button
                    key={group}
                    type="button"
                    onClick={() => setSelectedGroup(group)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                      selectedGroup === group
                        ? "bg-[#0146AD] text-white shadow-xs"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
                    }`}
                  >
                    {group}
                  </button>
                ))}
              </div>

              {/* Available Pages List */}
              <div className="max-h-[460px] space-y-2 overflow-y-auto pr-1">
                {filteredPages.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400">
                    No matching pages found for &ldquo;{searchQuery}&rdquo;.
                  </div>
                ) : (
                  filteredPages.map((page) => {
                    const Icon = ICON_MAP[page.iconName] || Package;
                    const isAdded = activeIds.has(page.id);

                    return (
                      <div
                        key={page.id}
                        className={`flex items-center justify-between rounded-lg border p-2.5 transition ${
                          isAdded
                            ? "border-slate-100 bg-slate-50/70"
                            : "border-slate-200 bg-white hover:border-blue-200 hover:shadow-xs"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className={`flex h-8 w-8 items-center justify-center rounded-md ${
                              isAdded
                                ? "bg-slate-200 text-slate-500"
                                : page.color === "emerald"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-blue-100 text-[#0146AD]"
                            }`}
                          >
                            <Icon size={16} />
                          </div>

                          <div>
                            <div className="flex items-center gap-2">
                              <span
                                className={`text-xs font-semibold ${
                                  isAdded ? "text-slate-500" : "text-slate-800"
                                }`}
                              >
                                {page.title}
                              </span>
                              <span className="rounded bg-slate-100 px-1.5 py-0.2 text-[9px] font-medium text-slate-600">
                                {page.group}
                              </span>
                            </div>
                            <span className="text-[11px] text-slate-400">
                              {page.description || page.path}
                            </span>
                          </div>
                        </div>

                        <div>
                          {isAdded ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400">
                              <Check size={12} />
                              Added
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleAdd(page)}
                              className="inline-flex items-center gap-1 rounded-md bg-[#0146AD] px-2.5 py-1 text-xs font-semibold text-white shadow-xs hover:bg-[#003f98]"
                            >
                              <Plus size={13} />
                              Add
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </MineWhiteBody>
      </div>
    </Layout>
  );
}
