import { useEffect, useState, useMemo, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  UtensilsCrossed,
  Search,
  Plus,
  ArrowUp,
  ArrowDown,
  Trash2,
  Edit2,
  Check,
  X,
  Layers,
  ShoppingBag,
  AlertTriangle,
  Loader2,
  CheckSquare,
  Square,
  Star,
  Flame,
  LayoutGrid,
  ExternalLink,
} from "lucide-react";
import ModuleTabs from "../../../components/common/ModuleTabs";
import Breadcrumb from "../../../components/common/Breadcrumb";
import Layout from "../../../components/layout/Layout";
import ItemAddonsPanel from "./ItemAddonsPanel";
import { getProducts } from "../../../services/creations/productService";
import { getCategories } from "../../../services/creations/categoryService";
import { getAllBundles, type Bundle } from "../../../services/inventory/bundleService";
import {
  getRestaurantMenuConfig,
  updateRestaurantMenuConfig,
  getMenuSections,
  createMenuSection,
  updateMenuSection,
  deleteMenuSection,
  reorderMenuSections,
  getMenuSectionItems,
  addProductsToMenuSection,
  removeProductFromMenuSection,
  reorderMenuSectionProducts,
  getRestaurantFavorites,
  addRestaurantFavorite,
  removeRestaurantFavorite,
  getRestaurantPopular,
  type MenuSection,
  type MenuSectionItem,
  type PopularItem,
} from "../../../services/billing/restaurantMenuService";
import { currencySign, formatMoney } from "../../../utils/currency";

type ProductItem = {
  id: number;
  name: string;
  product_code?: string;
  category_id?: number | null;
  category_name?: string;
  price?: number;
  is_active?: boolean;
  item_type?: string;
  sale_tax_percent?: number;
  default_sales_tax_id?: number | null;
  kitchen_id?: number | null;
};

type CategoryItem = {
  id: number;
  name: string;
};

type SelectedSectionKey = "builtin-all" | "builtin-favorites" | "builtin-popular" | "builtin-combos" | "builtin-addons" | number;

const extractRows = (res: any) => {
  const data = res?.data?.data ?? res?.data ?? [];
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(data?.rows)) return data.rows;
  return [];
};

export default function RestaurantMenuConfigPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [savingCurated, setSavingCurated] = useState(false);

  // Global Curation state
  const [curatedEnabled, setCuratedEnabled] = useState(false);
  const [curatedProductIds, setCuratedProductIds] = useState<Set<number>>(new Set());

  // Catalog Data
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);

  // Built-in Data
  const [favoriteIds, setFavoriteIds] = useState<Set<number>>(new Set());
  const [popularItems, setPopularItems] = useState<PopularItem[]>([]);
  const [combos, setCombos] = useState<Bundle[]>([]);

  // Custom Menu Sections State
  const [sections, setSections] = useState<MenuSection[]>([]);
  const [selectedSectionKey, setSelectedSectionKey] = useState<SelectedSectionKey>("builtin-all");
  const [sectionItems, setSectionItems] = useState<MenuSectionItem[]>([]);
  const [loadingItems, setLoadingItems] = useState(false);

  // Search in right pane
  const addonsPanelRef = useRef<HTMLDivElement>(null);
  const [itemSearch, setItemSearch] = useState("");
  const [allProductsCatFilter, setAllProductsCatFilter] = useState<number | "all">("all");

  // Modals state
  const [sectionModalOpen, setSectionModalOpen] = useState(false);
  const [editingSection, setEditingSection] = useState<MenuSection | null>(null);
  const [sectionNameInput, setSectionNameInput] = useState("");
  const [sectionActiveInput, setSectionActiveInput] = useState(true);
  const [sectionModalSaving, setSectionModalSaving] = useState(false);

  // Delete Section Confirmation
  const [deleteSectionConfirm, setDeleteSectionConfirm] = useState<MenuSection | null>(null);

  // Add Products Modal State
  const [addProductsModalOpen, setAddProductsModalOpen] = useState(false);
  const [pickerSearch, setPickerSearch] = useState("");
  const [pickerCategoryId, setPickerCategoryId] = useState<number | "all">("all");
  const [pickerSelectedIds, setPickerSelectedIds] = useState<Set<number>>(new Set());
  const [addingProducts, setAddingProducts] = useState(false);

  // Load Initial Data
  const loadInitialData = useCallback(async () => {
    setLoading(true);
    try {
      const [prodsRes, catsRes, configRes, sectionsRes, favRes, popRes, bundlesRes] = await Promise.all([
        getProducts().catch(() => ({ data: { data: [] } })),
        getCategories().catch(() => ({ data: { data: [] } })),
        getRestaurantMenuConfig().catch(() => ({ data: { data: { enabled: false, product_ids: [] } } })),
        getMenuSections(true).catch(() => ({ data: { data: [] } })),
        getRestaurantFavorites().catch(() => ({ data: { data: [] } })),
        getRestaurantPopular(12).catch(() => ({ data: { data: [] } })),
        getAllBundles().catch(() => ({ data: { data: [] } })),
      ]);

      const catRows = extractRows(catsRes).map((c: any) => ({
        id: c.id,
        name: c.name ?? c.category_name ?? "",
      }));
      setCategories(catRows);
      const catMap = new Map(catRows.map((c: CategoryItem) => [c.id, c.name]));

      const rawProds = extractRows(prodsRes);
      const prodRows: ProductItem[] = rawProds
        .filter((p: any) => p.is_active !== false)
        .map((p: any) => ({
          id: p.id,
          name: p.name ?? p.product_name ?? `Item #${p.id}`,
          product_code: p.product_code ?? p.code ?? "",
          category_id: p.category_id ?? p.category?.id ?? null,
          category_name: catMap.get(p.category_id ?? p.category?.id) ?? "Uncategorized",
          price: Number(p.selling_price_inc_tax ?? p.price ?? 0),
          is_active: p.is_active !== false,
          item_type: p.item_type,
          sale_tax_percent: Number(p.sale_tax_percent ?? 0),
          default_sales_tax_id: p.default_sales_tax_id ?? null,
          kitchen_id: p.kitchen_id ?? null,
        }));
      setProducts(prodRows);

      const configData = configRes?.data?.data ?? configRes?.data ?? {};
      setCuratedEnabled(Boolean(configData.enabled));
      const pids: number[] = Array.isArray(configData.product_ids) ? configData.product_ids : [];
      setCuratedProductIds(new Set(pids));

      const secData = sectionsRes?.data?.data ?? sectionsRes?.data ?? [];
      const secList: MenuSection[] = Array.isArray(secData) ? secData : [];
      setSections(secList);

      const favData = favRes?.data?.data ?? favRes?.data ?? [];
      const favList: number[] = Array.isArray(favData) ? favData : [];
      setFavoriteIds(new Set(favList));

      const popData = popRes?.data?.data ?? popRes?.data ?? [];
      setPopularItems(Array.isArray(popData) ? popData : []);

      const bData = extractRows(bundlesRes);
      setCombos(Array.isArray(bData) ? bData : []);
    } catch (err: any) {
      console.error(err);
      toast.error("Failed to load restaurant menu data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // Load items when a custom section is selected
  const loadSectionItems = useCallback(async (sectionId: number) => {
    setLoadingItems(true);
    try {
      const res = await getMenuSectionItems(sectionId);
      const items = res?.data?.data ?? res?.data ?? [];
      setSectionItems(Array.isArray(items) ? items : []);
    } catch (err: any) {
      console.error(err);
      toast.error("Failed to load section products");
    } finally {
      setLoadingItems(false);
    }
  }, []);

  useEffect(() => {
    if (typeof selectedSectionKey === "number") {
      loadSectionItems(selectedSectionKey);
    } else {
      setSectionItems([]);
    }
  }, [selectedSectionKey, loadSectionItems]);

  const selectedCustomSection = useMemo(() => {
    if (typeof selectedSectionKey !== "number") return null;
    return sections.find((s) => s.id === selectedSectionKey) || null;
  }, [sections, selectedSectionKey]);

  // Section CRUD Handlers
  const openCreateSectionModal = () => {
    setEditingSection(null);
    setSectionNameInput("");
    setSectionActiveInput(true);
    setSectionModalOpen(true);
  };

  const openEditSectionModal = (sec: MenuSection, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingSection(sec);
    setSectionNameInput(sec.section_name);
    setSectionActiveInput(sec.is_active);
    setSectionModalOpen(true);
  };

  const handleSaveSection = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = sectionNameInput.trim();
    if (!name) {
      toast.error("Section name is required");
      return;
    }

    setSectionModalSaving(true);
    try {
      if (editingSection) {
        const res = await updateMenuSection(editingSection.id, {
          section_name: name,
          is_active: sectionActiveInput,
        });
        const updated = res.data?.data;
        setSections((prev) =>
          prev.map((s) => (s.id === editingSection.id ? { ...s, ...updated } : s))
        );
        toast.success("Section updated successfully");
      } else {
        const nextOrder =
          sections.length > 0 ? Math.max(...sections.map((s) => s.display_order)) + 1 : 1;
        const res = await createMenuSection({
          section_name: name,
          display_order: nextOrder,
          is_active: sectionActiveInput,
        });
        const created = res.data?.data;
        if (created) {
          setSections((prev) => [...prev, created]);
          setSelectedSectionKey(created.id);
        }
        toast.success("Section created successfully");
      }
      setSectionModalOpen(false);
    } catch (err: any) {
      console.error(err);
      toast.error(err?.response?.data?.detail || "Failed to save section");
    } finally {
      setSectionModalSaving(false);
    }
  };

  const handleToggleSectionActive = async (sec: MenuSection, e: React.MouseEvent) => {
    e.stopPropagation();
    const newActive = !sec.is_active;
    try {
      await updateMenuSection(sec.id, { is_active: newActive });
      setSections((prev) =>
        prev.map((s) => (s.id === sec.id ? { ...s, is_active: newActive } : s))
      );
      toast.success(`Section ${newActive ? "activated" : "deactivated"}`);
    } catch (err: any) {
      console.error(err);
      toast.error("Failed to update section status");
    }
  };

  const handleDeleteSection = async () => {
    if (!deleteSectionConfirm) return;
    const secId = deleteSectionConfirm.id;
    try {
      await deleteMenuSection(secId);
      setSections((prev) => prev.filter((s) => s.id !== secId));
      if (selectedSectionKey === secId) {
        setSelectedSectionKey("builtin-all");
      }
      toast.success("Section deleted successfully");
    } catch (err: any) {
      console.error(err);
      toast.error(err?.response?.data?.detail || "Failed to delete section");
    } finally {
      setDeleteSectionConfirm(null);
    }
  };

  const handleMoveSection = async (index: number, direction: "up" | "down", e: React.MouseEvent) => {
    e.stopPropagation();
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= sections.length) return;

    const newSections = [...sections];
    const temp = newSections[index];
    newSections[index] = newSections[targetIndex];
    newSections[targetIndex] = temp;

    const orders = newSections.map((s, idx) => ({
      id: s.id,
      display_order: idx + 1,
    }));

    setSections(newSections.map((s, idx) => ({ ...s, display_order: idx + 1 })));

    try {
      await reorderMenuSections(orders);
    } catch (err: any) {
      console.error(err);
      toast.error("Failed to reorder sections");
      loadInitialData();
    }
  };

  // Favorites Management Handlers
  const favoriteProducts = useMemo(() => {
    return products.filter((p) => favoriteIds.has(p.id));
  }, [products, favoriteIds]);

  const handleRemoveFavorite = async (productId: number) => {
    try {
      await removeRestaurantFavorite(productId);
      setFavoriteIds((prev) => {
        const next = new Set(prev);
        next.delete(productId);
        return next;
      });
      toast.success("Removed from favorites");
    } catch (err: any) {
      console.error(err);
      toast.error("Failed to remove favorite");
    }
  };

  // Section Product Operations
  const handleRemoveProductFromSection = async (productId: number) => {
    if (typeof selectedSectionKey !== "number") return;
    try {
      await removeProductFromMenuSection(selectedSectionKey, productId);
      setSectionItems((prev) => prev.filter((p) => p.product_id !== productId));
      setSections((prev) =>
        prev.map((s) =>
          s.id === selectedSectionKey
            ? { ...s, items_count: Math.max(0, s.items_count - 1), product_ids: s.product_ids.filter((id) => id !== productId) }
            : s
        )
      );
      toast.success("Product removed from section");
    } catch (err: any) {
      console.error(err);
      toast.error("Failed to remove product");
    }
  };

  const handleMoveProduct = async (index: number, direction: "up" | "down") => {
    if (typeof selectedSectionKey !== "number") return;
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= sectionItems.length) return;

    const newItems = [...sectionItems];
    const temp = newItems[index];
    newItems[index] = newItems[targetIndex];
    newItems[targetIndex] = temp;

    const orders = newItems.map((it, idx) => ({
      product_id: it.product_id,
      display_order: idx + 1,
    }));

    setSectionItems(newItems.map((it, idx) => ({ ...it, display_order: idx + 1 })));

    try {
      await reorderMenuSectionProducts(selectedSectionKey, orders);
    } catch (err: any) {
      console.error(err);
      toast.error("Failed to reorder products");
      if (typeof selectedSectionKey === "number") loadSectionItems(selectedSectionKey);
    }
  };

  // Add Products Modal Handlers (Handles both custom sections & favorites)
  const isAddingToFavorites = selectedSectionKey === "builtin-favorites";
  const existingProductIds = useMemo(() => {
    if (isAddingToFavorites) return favoriteIds;
    return new Set(sectionItems.map((it) => it.product_id));
  }, [isAddingToFavorites, favoriteIds, sectionItems]);

  const targetTitle = useMemo(() => {
    if (isAddingToFavorites) return "Favorites";
    if (selectedCustomSection) return selectedCustomSection.section_name;
    return "Section";
  }, [isAddingToFavorites, selectedCustomSection]);

  const openAddProductsModal = () => {
    setPickerSearch("");
    setPickerCategoryId("all");
    setPickerSelectedIds(new Set());
    setAddProductsModalOpen(true);
  };

  const filteredPickerProducts = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (pickerCategoryId !== "all" && p.category_id !== pickerCategoryId) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.product_code && p.product_code.toLowerCase().includes(q))
      );
    });
  }, [products, pickerSearch, pickerCategoryId]);

  const handleTogglePickerSelect = (id: number) => {
    if (existingProductIds.has(id)) return;
    setPickerSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handlePickerSelectAllFiltered = () => {
    setPickerSelectedIds((prev) => {
      const next = new Set(prev);
      for (const p of filteredPickerProducts) {
        if (!existingProductIds.has(p.id)) {
          next.add(p.id);
        }
      }
      return next;
    });
  };

  const handlePickerDeselectAllFiltered = () => {
    setPickerSelectedIds((prev) => {
      const next = new Set(prev);
      for (const p of filteredPickerProducts) {
        next.delete(p.id);
      }
      return next;
    });
  };

  const handleCommitAddProducts = async () => {
    if (pickerSelectedIds.size === 0) return;
    setAddingProducts(true);
    try {
      const productIdsToAdd = Array.from(pickerSelectedIds);

      if (isAddingToFavorites) {
        // Add to Favorites
        for (const pid of productIdsToAdd) {
          await addRestaurantFavorite(pid);
        }
        setFavoriteIds((prev) => {
          const next = new Set(prev);
          productIdsToAdd.forEach((id) => next.add(id));
          return next;
        });
        toast.success(`Added ${productIdsToAdd.length} products to favorites`);
      } else if (typeof selectedSectionKey === "number") {
        // Add to Custom Section
        const res = await addProductsToMenuSection(selectedSectionKey, productIdsToAdd);
        const updatedItems = res.data?.data ?? [];
        setSectionItems(Array.isArray(updatedItems) ? updatedItems : []);

        setSections((prev) =>
          prev.map((s) =>
            s.id === selectedSectionKey
              ? {
                  ...s,
                  items_count: updatedItems.length,
                  product_ids: updatedItems.map((it: MenuSectionItem) => it.product_id),
                }
              : s
          )
        );

        toast.success(`Added ${productIdsToAdd.length} products to section`);
      }

      // Auto-whitelist updates
      setCuratedProductIds((prev) => {
        const next = new Set(prev);
        productIdsToAdd.forEach((id) => next.add(id));
        return next;
      });

      setAddProductsModalOpen(false);
    } catch (err: any) {
      console.error(err);
      toast.error(err?.response?.data?.detail || "Failed to add products");
    } finally {
      setAddingProducts(false);
    }
  };

  // Global Curation Toggle & Save
  const handleToggleCurated = () => {
    if (!curatedEnabled && curatedProductIds.size === 0) {
      toast("Add products before activating curated menu", {
        icon: "⚠️",
      });
    }
    setCuratedEnabled((v) => !v);
  };

  const handleSaveCurated = async () => {
    if (curatedEnabled && curatedProductIds.size === 0) {
      toast.error("Cannot activate curated menu with 0 items selected. Please add products to custom sections or favorites.");
      return;
    }

    setSavingCurated(true);
    try {
      await updateRestaurantMenuConfig({
        enabled: curatedEnabled,
        product_ids: Array.from(curatedProductIds),
      });
      toast.success("Menu curation settings saved successfully");
    } catch (err: any) {
      console.error(err);
      toast.error(err?.response?.data?.detail || "Failed to save menu configuration");
    } finally {
      setSavingCurated(false);
    }
  };

  // Filtered views for Right Pane
  const filteredAllProducts = useMemo(() => {
    const q = itemSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (allProductsCatFilter !== "all" && p.category_id !== allProductsCatFilter) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.product_code && p.product_code.toLowerCase().includes(q))
      );
    });
  }, [products, itemSearch, allProductsCatFilter]);

  const filteredFavorites = useMemo(() => {
    const q = itemSearch.trim().toLowerCase();
    return favoriteProducts.filter((p) => {
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.product_code && p.product_code.toLowerCase().includes(q))
      );
    });
  }, [favoriteProducts, itemSearch]);

  const filteredPopular = useMemo(() => {
    const q = itemSearch.trim().toLowerCase();
    return popularItems.filter((p) => {
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        Boolean(p.barcode && p.barcode.toLowerCase().includes(q))
      );
    });
  }, [popularItems, itemSearch]);

  const filteredCustomItems = useMemo(() => {
    const q = itemSearch.trim().toLowerCase();
    if (!q) return sectionItems;
    return sectionItems.filter(
      (it) =>
        it.name.toLowerCase().includes(q) ||
        (it.product_code && it.product_code.toLowerCase().includes(q))
    );
  }, [sectionItems, itemSearch]);

  // Sellable items that charge a plain tax % but have no Tax Master tax. Their sales tax posts to the single
  // "OUTPUT TAX <rate>" bucket, so GST returns show no CGST/SGST split for them.
  // Only shown for companies that already use Tax Master on some item; a company that never links one is not nagged.
  const usesTaxMaster = products.some((p) => Boolean(p.default_sales_tax_id));
  const unmappedTaxItems = !usesTaxMaster ? [] : products.filter(
    (p) => p.item_type !== "raw_material" && p.item_type !== "service"
      && Number(p.sale_tax_percent ?? 0) > 0 && !p.default_sales_tax_id,
  );

  if (loading) {
    return (
      <Layout>
        <div className="space-y-3">
          <Breadcrumb type="kot" label="Restaurant Menu" />
          <ModuleTabs type="kot" />
          <div className="flex items-center justify-center p-8">
            <div className="flex items-center gap-3 text-slate-500 font-medium text-sm">
              <Loader2 className="animate-spin text-[#0D47A1]" size={20} />
              Loading Restaurant Menu Manager...
            </div>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
    <div className="space-y-3">
      <Breadcrumb type="kot" label="Restaurant Menu" />
      <ModuleTabs type="kot" />

      <div className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 space-y-4">
        {/* Header Bar */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-[#0D47A1]">
              <UtensilsCrossed size={22} />
              <h1 className="text-lg font-bold text-slate-900">Restaurant Menu Manager</h1>
              {unmappedTaxItems.length > 0 && (
                <span className="relative group inline-flex">
                  <button
                    type="button"
                    aria-label={`${unmappedTaxItems.length} item(s) have a tax % but no Tax Master tax`}
                    className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-700 focus:outline-none focus:ring-2 focus:ring-amber-300"
                  >
                    <AlertTriangle size={13} />
                    {unmappedTaxItems.length}
                  </button>
                  <span
                    role="tooltip"
                    className="pointer-events-none absolute left-0 top-full z-30 mt-1.5 hidden w-72 rounded-lg border border-slate-200 bg-white p-3 text-xs font-normal text-slate-700 shadow-lg group-hover:block group-focus-within:block"
                  >
                    <span className="block font-bold text-amber-700">Tax Master not linked</span>
                    <span className="mt-1 block">
                      {unmappedTaxItems.slice(0, 8).map((p) => p.name.trim()).join(", ")}
                      {unmappedTaxItems.length > 8 ? ` and ${unmappedTaxItems.length - 8} more` : ""}
                      {" "}charge a tax % but have no Tax Master tax, so their tax is reported as "Legacy / Unmapped"
                      with no CGST/SGST split.
                    </span>
                    <span className="mt-1 block text-slate-500">
                      Link a Tax Master tax in the item to fix it for new bills. Posted bills are not changed.
                    </span>
                  </span>
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Organize POS tabs, add-ons, and combos. Curation OFF = all items show on POS · ON = only ticked items show.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Curate Restaurant Menu Switch */}
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5">
              <span className="text-xs font-semibold text-slate-700">
                Curate Restaurant Menu:
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={curatedEnabled}
                onClick={handleToggleCurated}
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold transition shadow-2xs ${
                  curatedEnabled
                    ? "bg-emerald-600 text-white"
                    : "bg-slate-200 text-slate-700 hover:bg-slate-300"
                }`}
              >
                <span>{curatedEnabled ? "ON" : "OFF"}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleSaveCurated}
              disabled={savingCurated}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#0D47A1] text-white hover:bg-blue-800 disabled:opacity-50 transition shadow-xs"
            >
              {savingCurated ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
              Save Curation Mode
            </button>
          </div>
        </div>

        {/* Empty Menu Protection Banner */}
        {curatedEnabled && curatedProductIds.size === 0 && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 flex items-start gap-3 text-amber-900 shadow-2xs">
            <AlertTriangle className="text-amber-600 shrink-0 mt-0.5" size={18} />
            <div className="text-xs space-y-1">
              <div className="font-bold">Empty Menu Protection Warning</div>
              <p className="text-amber-800">
                Menu curation is active, but 0 products are on the menu. Restaurant POS will show an empty-menu message until you tick products under All Items and save.
              </p>
            </div>
          </div>
        )}

        {/* Two-Pane Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* LEFT PANE — BUILT-IN & CUSTOM SECTIONS (3 cols on desktop) */}
          <div className="lg:col-span-3 bg-white rounded-xl border border-slate-200 shadow-xs flex flex-col lg:min-h-[540px] overflow-hidden">
            <div className="p-3 border-b border-slate-100">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                Built-In Sections
              </span>
            </div>

            {/* Built-in Sections List */}
            <div className="p-2 space-y-1 border-b border-slate-100">
              {/* All Items */}
              <button
                type="button"
                onClick={() => setSelectedSectionKey("builtin-all")}
                className={`w-full flex items-center justify-between p-2.5 rounded-lg text-left transition ${
                  selectedSectionKey === "builtin-all"
                    ? "bg-blue-50/80 border border-[#0D47A1] text-[#0D47A1] font-bold shadow-xs"
                    : "text-slate-800 hover:bg-slate-50 font-medium border border-transparent"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <LayoutGrid
                    size={16}
                    className={selectedSectionKey === "builtin-all" ? "text-[#0D47A1]" : "text-blue-600"}
                  />
                  <span className="text-xs">All Items</span>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600">
                  {products.length}
                </span>
              </button>

              {/* Favorites */}
              <button
                type="button"
                onClick={() => setSelectedSectionKey("builtin-favorites")}
                className={`w-full flex items-center justify-between p-2.5 rounded-lg text-left transition ${
                  selectedSectionKey === "builtin-favorites"
                    ? "bg-blue-50/80 border border-[#0D47A1] text-[#0D47A1] font-bold shadow-xs"
                    : "text-slate-800 hover:bg-slate-50 font-medium border border-transparent"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Star
                    size={16}
                    className={
                      selectedSectionKey === "builtin-favorites"
                        ? "fill-[#0D47A1] text-[#0D47A1]"
                        : "fill-amber-400 text-amber-500"
                    }
                  />
                  <span className="text-xs">Favorites</span>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                  {favoriteIds.size}
                </span>
              </button>

              {/* Popular */}
              <button
                type="button"
                onClick={() => setSelectedSectionKey("builtin-popular")}
                className={`w-full flex items-center justify-between p-2.5 rounded-lg text-left transition ${
                  selectedSectionKey === "builtin-popular"
                    ? "bg-blue-50/80 border border-[#0D47A1] text-[#0D47A1] font-bold shadow-xs"
                    : "text-slate-800 hover:bg-slate-50 font-medium border border-transparent"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Flame
                    size={16}
                    className={selectedSectionKey === "builtin-popular" ? "text-[#0D47A1]" : "text-rose-500"}
                  />
                  <span className="text-xs">Popular</span>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800">
                  {popularItems.length}
                </span>
              </button>

              {/* Combos */}
              <button
                type="button"
                onClick={() => setSelectedSectionKey("builtin-combos")}
                className={`w-full flex items-center justify-between p-2.5 rounded-lg text-left transition ${
                  selectedSectionKey === "builtin-combos"
                    ? "bg-blue-50/80 border border-[#0D47A1] text-[#0D47A1] font-bold shadow-xs"
                    : "text-slate-800 hover:bg-slate-50 font-medium border border-transparent"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <UtensilsCrossed
                    size={16}
                    className={selectedSectionKey === "builtin-combos" ? "text-[#0D47A1]" : "text-orange-500"}
                  />
                  <span className="text-xs">Combos</span>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-100 text-orange-800">
                  {combos.length}
                </span>
              </button>

              {/* Add-ons (paid extras offered with a dish) */}
              <button
                type="button"
                onClick={() => {
                  setSelectedSectionKey("builtin-addons");
                  setTimeout(() => addonsPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
                }}
                className={`w-full flex items-center justify-between p-2.5 rounded-lg text-left transition ${
                  selectedSectionKey === "builtin-addons"
                    ? "bg-blue-50/80 border border-[#0D47A1] text-[#0D47A1] font-bold shadow-xs"
                    : "text-slate-800 hover:bg-slate-50 font-medium border border-transparent"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Plus size={16} className={selectedSectionKey === "builtin-addons" ? "text-[#0D47A1]" : "text-emerald-600"} />
                  <span className="text-xs">Add-ons</span>
                </div>
              </button>
            </div>

            {/* Custom Sections Header */}
            <div className="p-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                Custom Sections ({sections.length})
              </span>
              <button
                type="button"
                onClick={openCreateSectionModal}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg bg-[#0D47A1] text-white hover:bg-blue-800 transition shadow-2xs"
              >
                <Plus size={13} />
                New Section
              </button>
            </div>

            {/* Custom Sections List */}
            <div className="p-2 flex-1 overflow-y-auto max-h-[360px] space-y-1.5">
              {sections.length === 0 ? (
                <div className="p-5 text-center text-slate-400 space-y-1.5">
                  <Layers size={28} className="mx-auto text-slate-300" />
                  <p className="text-xs font-medium">No custom sections yet</p>
                  <p className="text-[11px] text-slate-400">
                    Click "+ New Section" to group menu items into custom POS tabs.
                  </p>
                </div>
              ) : (
                sections.map((sec, idx) => {
                  const isSelected = selectedSectionKey === sec.id;
                  return (
                    <div
                      key={sec.id}
                      onClick={() => setSelectedSectionKey(sec.id)}
                      className={`group flex items-center justify-between p-2 rounded-lg border cursor-pointer transition ${
                        isSelected
                          ? "bg-blue-50/80 border-[#0D47A1] shadow-xs"
                          : "bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/50"
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        {/* Up/Down buttons */}
                        <div className="flex flex-col gap-0.5 text-slate-400">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={(e) => handleMoveSection(idx, "up", e)}
                            className="p-0.5 hover:text-slate-700 disabled:opacity-20"
                            title="Move section up"
                          >
                            <ArrowUp size={11} />
                          </button>
                          <button
                            type="button"
                            disabled={idx === sections.length - 1}
                            onClick={(e) => handleMoveSection(idx, "down", e)}
                            className="p-0.5 hover:text-slate-700 disabled:opacity-20"
                            title="Move section down"
                          >
                            <ArrowDown size={11} />
                          </button>
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`text-xs font-bold truncate ${
                                isSelected ? "text-[#0D47A1]" : "text-slate-800"
                              }`}
                            >
                              {sec.section_name}
                            </span>
                            {!sec.is_active && (
                              <span className="px-1.5 py-0.2 rounded text-[10px] font-semibold bg-slate-100 text-slate-500">
                                Hidden
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-400 font-medium">
                            {sec.items_count} {sec.items_count === 1 ? "item" : "items"}
                          </div>
                        </div>
                      </div>

                      {/* Action buttons */}
                      <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100">
                        <button
                          type="button"
                          onClick={(e) => handleToggleSectionActive(sec, e)}
                          title={sec.is_active ? "Visible in POS" : "Hidden in POS"}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition ${
                            sec.is_active
                              ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                              : "bg-slate-200 text-slate-600 hover:bg-slate-300"
                          }`}
                        >
                          {sec.is_active ? "Active" : "Off"}
                        </button>

                        <button
                          type="button"
                          onClick={(e) => openEditSectionModal(sec, e)}
                          title="Rename section"
                          className="p-1 text-slate-400 hover:text-slate-700 rounded hover:bg-slate-100"
                        >
                          <Edit2 size={12} />
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeleteSectionConfirm(sec);
                          }}
                          title="Delete section"
                          className="p-1 text-slate-400 hover:text-red-600 rounded hover:bg-red-50"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* RIGHT PANE — SECTION CONTENT (9 cols on desktop) */}
          <div className="lg:col-span-9 bg-white rounded-xl border border-slate-200 shadow-xs flex flex-col min-h-[540px] overflow-hidden">
            {/* 1. All Items View */}
            {selectedSectionKey === "builtin-all" && (
              <div className="flex flex-col h-full">
                <div className="p-3.5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <LayoutGrid size={18} className="text-blue-600" />
                      <h2 className="text-sm font-bold text-slate-900">All Items</h2>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800">
                        {filteredAllProducts.length} of {products.length}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Tick the products that belong on the Restaurant POS menu, then press Save Curation Mode. Unticked products stay in the ERP catalog.
                      {" "}
                      <span className="font-semibold text-slate-700">{curatedProductIds.size} on menu</span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative min-w-0 flex-1 sm:flex-none">
                      <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Search products..."
                        value={itemSearch}
                        onChange={(e) => setItemSearch(e.target.value)}
                        className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 focus:outline-none focus:ring-1 focus:ring-[#0D47A1] w-full sm:w-44"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setCuratedProductIds((prev) => {
                          const next = new Set(prev);
                          filteredAllProducts.forEach((p) => next.add(p.id));
                          return next;
                        })
                      }
                      className="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    >
                      Add shown
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setCuratedProductIds((prev) => {
                          const next = new Set(prev);
                          filteredAllProducts.forEach((p) => next.delete(p.id));
                          return next;
                        })
                      }
                      className="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    >
                      Remove shown
                    </button>

                    <select
                      value={allProductsCatFilter}
                      onChange={(e) =>
                        setAllProductsCatFilter(e.target.value === "all" ? "all" : Number(e.target.value))
                      }
                      className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 focus:outline-none focus:ring-1 focus:ring-[#0D47A1] bg-white text-slate-700"
                    >
                      <option value="all">All Categories</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="p-3 flex-1 overflow-y-auto max-h-[520px]">
                  <div className="border border-slate-200 rounded-lg overflow-x-auto">
                    <table className="w-full min-w-[480px] text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[10px] tracking-wider">
                          <th className="py-2.5 px-3 w-16 text-center">On menu</th>
                          <th className="py-2.5 px-3">Product Name</th>
                          <th className="py-2.5 px-3">Category</th>
                          <th className="py-2.5 px-3 text-right">Selling Price</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredAllProducts.map((p) => (
                          <tr key={p.id} className="hover:bg-slate-50/70 transition">
                            <td className="py-2 px-3 text-center">
                              <input
                                type="checkbox"
                                aria-label={`On restaurant menu: ${p.name}`}
                                checked={curatedProductIds.has(p.id)}
                                onChange={() =>
                                  setCuratedProductIds((prev) => {
                                    const next = new Set(prev);
                                    if (next.has(p.id)) next.delete(p.id);
                                    else next.add(p.id);
                                    return next;
                                  })
                                }
                              />
                            </td>
                            <td className="py-2 px-3 font-medium text-slate-800">
                              <div>{p.name}</div>
                              {p.product_code && (
                                <div className="text-[10px] text-slate-400 font-mono">#{p.product_code}</div>
                              )}
                            </td>
                            <td className="py-2 px-3">
                              <span className="inline-block px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-600">
                                {p.category_name}
                              </span>
                            </td>
                            <td className="py-2 px-3 text-right font-semibold text-slate-900">
                              {currencySign()}{formatMoney(Number(p.price || 0))}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* 2. Favorites Management View */}
            {selectedSectionKey === "builtin-favorites" && (
              <div className="flex flex-col h-full">
                <div className="p-3.5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Star size={18} className="fill-amber-400 text-amber-500" />
                      <h2 className="text-sm font-bold text-slate-900">Favorites Management</h2>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                        {favoriteProducts.length} items
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Configure quick-access products for cashiers in Restaurant POS.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative min-w-0 flex-1 sm:flex-none">
                      <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Search favorites..."
                        value={itemSearch}
                        onChange={(e) => setItemSearch(e.target.value)}
                        className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 focus:outline-none focus:ring-1 focus:ring-[#0D47A1] w-full sm:w-44"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={openAddProductsModal}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#0D47A1] text-white hover:bg-blue-800 transition shadow-xs"
                    >
                      <Plus size={14} />
                      Add to Favorites
                    </button>
                  </div>
                </div>

                <div className="p-3 flex-1 overflow-y-auto max-h-[520px]">
                  {favoriteProducts.length === 0 ? (
                    <div className="p-12 text-center space-y-3">
                      <Star size={36} className="mx-auto text-amber-300" />
                      <div className="text-xs font-semibold text-slate-700">No favorites added yet</div>
                      <p className="text-[11px] text-slate-500 max-w-sm mx-auto">
                        Add frequently sold products to Favorites so cashiers can quickly add them to orders in Restaurant POS.
                      </p>
                      <button
                        type="button"
                        onClick={openAddProductsModal}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#0D47A1] text-white hover:bg-blue-800 transition"
                      >
                        <Plus size={14} />
                        Add Products Now
                      </button>
                    </div>
                  ) : (
                    <div className="border border-slate-200 rounded-lg overflow-hidden">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[10px] tracking-wider">
                            <th className="py-2.5 px-3 w-10 text-center">#</th>
                            <th className="py-2.5 px-3">Product</th>
                            <th className="py-2.5 px-3">Category</th>
                            <th className="py-2.5 px-3 text-right">Price</th>
                            <th className="py-2.5 px-3 text-center w-20">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredFavorites.map((p, idx) => (
                            <tr key={p.id} className="hover:bg-slate-50/70 transition">
                              <td className="py-2 px-3 text-center text-slate-400 font-bold text-[11px]">
                                {idx + 1}
                              </td>
                              <td className="py-2 px-3 font-medium text-slate-800">
                                <div>{p.name}</div>
                                {p.product_code && (
                                  <div className="text-[10px] text-slate-400 font-mono">#{p.product_code}</div>
                                )}
                              </td>
                              <td className="py-2 px-3">
                                <span className="inline-block px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-600">
                                  {p.category_name}
                                </span>
                              </td>
                              <td className="py-2 px-3 text-right font-semibold text-slate-900">
                                {currencySign()}{formatMoney(Number(p.price || 0))}
                              </td>
                              <td className="py-2 px-3 text-center">
                                <button
                                  type="button"
                                  onClick={() => handleRemoveFavorite(p.id)}
                                  className="p-1 text-slate-400 hover:text-red-600 rounded hover:bg-red-50 transition"
                                  title="Remove from favorites"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 3. Popular Items View */}
            {selectedSectionKey === "builtin-popular" && (
              <div className="flex flex-col h-full">
                <div className="p-3.5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Flame size={18} className="text-rose-500" />
                      <h2 className="text-sm font-bold text-slate-900">Popular Items</h2>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800">
                        {popularItems.length} items
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Automatically ranked bestselling products and combos based on sales over the last 30 days.
                    </p>
                  </div>

                  <div className="relative">
                    <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search popular..."
                      value={itemSearch}
                      onChange={(e) => setItemSearch(e.target.value)}
                      className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 focus:outline-none focus:ring-1 focus:ring-[#0D47A1] w-44"
                    />
                  </div>
                </div>

                <div className="p-3 flex-1 overflow-y-auto max-h-[520px]">
                  {popularItems.length === 0 ? (
                    <div className="p-12 text-center space-y-3">
                      <Flame size={36} className="mx-auto text-rose-300" />
                      <div className="text-xs font-semibold text-slate-700">No popular sales recorded yet</div>
                      <p className="text-[11px] text-slate-500 max-w-sm mx-auto">
                        Popular items are automatically calculated by ranking completed sales and KOT invoices from the last 30 days. As orders are placed in Restaurant POS, top items will appear here automatically.
                      </p>
                    </div>
                  ) : (
                    <div className="border border-slate-200 rounded-lg overflow-hidden">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[10px] tracking-wider">
                            <th className="py-2.5 px-3 w-14 text-center">Rank</th>
                            <th className="py-2.5 px-3">Item Name</th>
                            <th className="py-2.5 px-3">Type</th>
                            <th className="py-2.5 px-3 text-center">Units Sold</th>
                            <th className="py-2.5 px-3 text-right">Price</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredPopular.map((it, idx) => (
                            <tr key={idx} className="hover:bg-slate-50/70 transition">
                              <td className="py-2 px-3 text-center">
                                <span
                                  className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-[10px] font-extrabold ${
                                    idx === 0
                                      ? "bg-amber-100 text-amber-900 border border-amber-300"
                                      : idx === 1
                                      ? "bg-slate-200 text-slate-800"
                                      : idx === 2
                                      ? "bg-orange-100 text-orange-900"
                                      : "text-slate-500"
                                  }`}
                                >
                                  {idx + 1}
                                </span>
                              </td>
                              <td className="py-2 px-3 font-medium text-slate-800">
                                <div>{it.name}</div>
                                {it.barcode && <div className="text-[10px] text-slate-400 font-mono">#{it.barcode}</div>}
                              </td>
                              <td className="py-2 px-3">
                                <span
                                  className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                                    it.is_bundle
                                      ? "bg-orange-100 text-orange-700"
                                      : "bg-blue-50 text-blue-700"
                                  }`}
                                >
                                  {it.is_bundle ? "Combo" : "Product"}
                                </span>
                              </td>
                              <td className="py-2 px-3 text-center font-bold text-slate-700">
                                {it.units_sold} sold
                              </td>
                              <td className="py-2 px-3 text-right font-semibold text-slate-900">
                                {currencySign()}{formatMoney(Number(it.price || 0))}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Add-ons View */}
            {selectedSectionKey === "builtin-addons" && (
              <div ref={addonsPanelRef}>
                <ItemAddonsPanel
                  products={products}
                  onProductCreated={(created) =>
                    setProducts((prev) => (prev.some((p) => p.id === created.id) ? prev : [...prev, created]))
                  }
                />
              </div>
            )}

            {/* 4. Combos View */}
            {selectedSectionKey === "builtin-combos" && (
              <div className="flex flex-col h-full">
                <div className="p-3.5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <UtensilsCrossed size={18} className="text-orange-500" />
                      <h2 className="text-sm font-bold text-slate-900">Restaurant Combos</h2>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-100 text-orange-800">
                        {combos.length} combos
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Combos and meal deals available in Restaurant POS. Managed via Combo Builder.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => navigate("/creation/combo-builder")}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#0D47A1] text-white hover:bg-blue-800 transition shadow-xs"
                  >
                    <ExternalLink size={14} />
                    Open Combo Builder
                  </button>
                </div>

                <div className="p-4 flex-1 overflow-y-auto max-h-[520px]">
                  {combos.length === 0 ? (
                    <div className="p-12 text-center space-y-3">
                      <UtensilsCrossed size={36} className="mx-auto text-orange-300" />
                      <div className="text-xs font-semibold text-slate-700">No combos created yet</div>
                      <p className="text-[11px] text-slate-500 max-w-sm mx-auto">
                        Create meal packages, burger combos, or drink bundles that cashiers can tap in one click on POS.
                      </p>
                      <button
                        type="button"
                        onClick={() => navigate("/creation/combo-builder")}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#0D47A1] text-white hover:bg-blue-800 transition"
                      >
                        <Plus size={14} />
                        Create First Combo
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {combos.map((c) => (
                        <div
                          key={c.id}
                          className="p-3 rounded-lg border border-orange-200 bg-orange-50/20 flex flex-col justify-between"
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <div className="font-bold text-xs text-slate-900">{c.name}</div>
                              <span className="font-extrabold text-xs text-emerald-600">
                                {currencySign()}{formatMoney(Number(c.price || 0))}
                              </span>
                            </div>
                            {c.barcode && (
                              <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                                #{c.barcode}
                              </div>
                            )}

                            <div className="mt-2 text-[11px] text-slate-600 space-y-0.5">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                Included:
                              </span>
                              <div className="flex flex-wrap gap-1 mt-1">
                                {(c.items || []).map((it, idx) => (
                                  <span
                                    key={idx}
                                    className="inline-flex items-center rounded bg-white border border-slate-200 px-1.5 py-0.5 text-[10px] font-medium text-slate-700"
                                  >
                                    <span className="font-bold text-orange-600 mr-1">{it.qty}×</span>
                                    {it.product_name || `Item #${it.product_id}`}
                                  </span>
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 5. Custom Section View */}
            {typeof selectedSectionKey === "number" && selectedCustomSection && (
              <div className="flex flex-col h-full">
                <div className="p-3.5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm font-bold text-slate-900">
                        {selectedCustomSection.section_name}
                      </h2>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800">
                        {sectionItems.length} products
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Arrange the order of products as they will appear in this section on POS.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative min-w-0 flex-1 sm:flex-none">
                      <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Search in section..."
                        value={itemSearch}
                        onChange={(e) => setItemSearch(e.target.value)}
                        className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 focus:outline-none focus:ring-1 focus:ring-[#0D47A1] w-full sm:w-44"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={openAddProductsModal}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#0D47A1] text-white hover:bg-blue-800 transition shadow-xs"
                    >
                      <Plus size={14} />
                      Add Products
                    </button>
                  </div>
                </div>

                <div className="p-3 flex-1 overflow-y-auto max-h-[520px]">
                  {loadingItems ? (
                    <div className="p-12 text-center text-slate-400 flex items-center justify-center gap-2">
                      <Loader2 size={18} className="animate-spin text-[#0D47A1]" />
                      <span className="text-xs">Loading section products...</span>
                    </div>
                  ) : sectionItems.length === 0 ? (
                    <div className="p-12 text-center space-y-3">
                      <ShoppingBag size={36} className="mx-auto text-slate-300" />
                      <div className="text-xs font-semibold text-slate-700">No products in this section yet</div>
                      <p className="text-[11px] text-slate-500 max-w-sm mx-auto">
                        Assign items from any category to build this custom menu section for the POS.
                      </p>
                      <button
                        type="button"
                        onClick={openAddProductsModal}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#0D47A1] text-white hover:bg-blue-800 transition"
                      >
                        <Plus size={14} />
                        Add Products Now
                      </button>
                    </div>
                  ) : (
                    <div className="border border-slate-200 rounded-lg overflow-hidden">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[10px] tracking-wider">
                            <th className="py-2.5 px-3 w-14 text-center">Order</th>
                            <th className="py-2.5 px-3">Product</th>
                            <th className="py-2.5 px-3">ERP Category</th>
                            <th className="py-2.5 px-3 text-right">Price</th>
                            <th className="py-2.5 px-3 text-center w-20">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredCustomItems.map((item, idx) => (
                            <tr key={item.id} className="hover:bg-slate-50/70 transition">
                              <td className="py-2 px-3 text-center">
                                <div className="flex items-center justify-center gap-1">
                                  <span className="text-[11px] font-bold text-slate-400 w-4">{idx + 1}</span>
                                  <div className="flex flex-col">
                                    <button
                                      type="button"
                                      disabled={idx === 0}
                                      onClick={() => handleMoveProduct(idx, "up")}
                                      className="p-0.5 text-slate-400 hover:text-slate-800 disabled:opacity-20"
                                      title="Move up"
                                    >
                                      <ArrowUp size={11} />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={idx === filteredCustomItems.length - 1}
                                      onClick={() => handleMoveProduct(idx, "down")}
                                      className="p-0.5 text-slate-400 hover:text-slate-800 disabled:opacity-20"
                                      title="Move down"
                                    >
                                      <ArrowDown size={11} />
                                    </button>
                                  </div>
                                </div>
                              </td>

                              <td className="py-2 px-3 font-medium text-slate-800">
                                <div>{item.name}</div>
                                {item.product_code && (
                                  <div className="text-[10px] text-slate-400 font-mono">#{item.product_code}</div>
                                )}
                              </td>

                              <td className="py-2 px-3">
                                <span className="inline-block px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-600">
                                  {item.category_name || "Uncategorized"}
                                </span>
                              </td>

                              <td className="py-2 px-3 text-right font-semibold text-slate-900">
                                {currencySign()}{formatMoney(item.price)}
                              </td>

                              <td className="py-2 px-3 text-center">
                                <button
                                  type="button"
                                  onClick={() => handleRemoveProductFromSection(item.product_id)}
                                  className="p-1 text-slate-400 hover:text-red-600 rounded hover:bg-red-50 transition"
                                  title="Remove from section"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* MODAL: Create / Edit Section */}
      {sectionModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-sm overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {editingSection ? "Edit Section Name" : "Create Menu Section"}
              </h3>
              <button
                type="button"
                onClick={() => setSectionModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveSection} className="p-4 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Section Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Fast Food, Beverages, Main Course"
                  value={sectionNameInput}
                  onChange={(e) => setSectionNameInput(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-1 focus:ring-[#0D47A1]"
                  autoFocus
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="sectionActiveCheck"
                  checked={sectionActiveInput}
                  onChange={(e) => setSectionActiveInput(e.target.checked)}
                  className="rounded text-[#0D47A1] focus:ring-blue-500 h-4 w-4"
                />
                <label htmlFor="sectionActiveCheck" className="text-xs font-medium text-slate-700">
                  Visible in Restaurant POS sidebar
                </label>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSectionModalOpen(false)}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={sectionModalSaving}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#0D47A1] text-white hover:bg-blue-800 disabled:opacity-50 transition"
                >
                  {sectionModalSaving && <Loader2 size={12} className="animate-spin" />}
                  {editingSection ? "Update Section" : "Create Section"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Delete Section Confirmation */}
      {deleteSectionConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-sm p-4 space-y-3">
            <div className="flex items-center gap-2 text-red-600 font-bold text-sm">
              <AlertTriangle size={18} />
              Delete Section
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Are you sure you want to delete{" "}
              <strong className="text-slate-900">"{deleteSectionConfirm.section_name}"</strong>?
              This will remove the custom section grouping. Products will remain safe in inventory and Favorites.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteSectionConfirm(null)}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteSection}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-red-600 text-white hover:bg-red-700 transition"
              >
                Delete Section
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Add Products to Section or Favorites */}
      {addProductsModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Add Products to "{targetTitle}"
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Select products to add. Products can belong to multiple sections and Favorites.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAddProductsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded"
              >
                <X size={16} />
              </button>
            </div>

            {/* Modal Toolbar */}
            <div className="p-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                <div className="relative flex-1">
                  <Search
                    size={13}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="text"
                    placeholder="Search by name or code..."
                    value={pickerSearch}
                    onChange={(e) => setPickerSearch(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-1 focus:ring-[#0D47A1]"
                  />
                </div>

                <select
                  value={pickerCategoryId}
                  onChange={(e) =>
                    setPickerCategoryId(
                      e.target.value === "all" ? "all" : Number(e.target.value)
                    )
                  }
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-1 focus:ring-[#0D47A1] bg-white text-slate-700"
                >
                  <option value="all">All Categories</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePickerSelectAllFiltered}
                  className="px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-200 rounded transition"
                >
                  Select All
                </button>
                <button
                  type="button"
                  onClick={handlePickerDeselectAllFiltered}
                  className="px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-200 rounded transition"
                >
                  Clear
                </button>
                <span className="text-xs font-bold text-[#0D47A1] ml-1">
                  {pickerSelectedIds.size} selected
                </span>
              </div>
            </div>

            {/* Modal Products List */}
            <div className="p-3 flex-1 overflow-y-auto max-h-[420px]">
              {filteredPickerProducts.length === 0 ? (
                <div className="p-8 text-center text-slate-400 text-xs">
                  No matching products found.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                  {filteredPickerProducts.map((p) => {
                    const alreadyPresent = existingProductIds.has(p.id);
                    const isSelected = pickerSelectedIds.has(p.id);
                    return (
                      <div
                        key={p.id}
                        onClick={() => !alreadyPresent && handleTogglePickerSelect(p.id)}
                        className={`flex items-center justify-between p-2.5 text-xs transition ${
                          alreadyPresent
                            ? "bg-slate-50 opacity-60 cursor-not-allowed"
                            : isSelected
                            ? "bg-blue-50/70 cursor-pointer"
                            : "hover:bg-slate-50 cursor-pointer"
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            disabled={alreadyPresent}
                            className="text-[#0D47A1] disabled:text-slate-300"
                          >
                            {alreadyPresent ? (
                              <CheckSquare size={16} />
                            ) : isSelected ? (
                              <CheckSquare size={16} />
                            ) : (
                              <Square size={16} className="text-slate-300" />
                            )}
                          </button>

                          <div>
                            <div className="font-medium text-slate-900">{p.name}</div>
                            <div className="text-[10px] text-slate-400">
                              {p.product_code && `#${p.product_code} • `}
                              {p.category_name}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          {alreadyPresent && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-200 text-slate-600">
                              Already Added
                            </span>
                          )}
                          <span className="font-semibold text-slate-900">
                            {currencySign()}{formatMoney(Number(p.price || 0))}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-3 border-t border-slate-100 bg-slate-50 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setAddProductsModalOpen(false)}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCommitAddProducts}
                disabled={addingProducts || pickerSelectedIds.size === 0}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-lg bg-[#0D47A1] text-white hover:bg-blue-800 disabled:opacity-50 transition shadow-xs"
              >
                {addingProducts && <Loader2 size={13} className="animate-spin" />}
                Add Selected ({pickerSelectedIds.size})
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
    </Layout>
  );
}
