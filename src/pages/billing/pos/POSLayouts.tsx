import type { ComponentProps, RefObject } from "react";
import { Menu, ShoppingCart } from "lucide-react";
import POSHeader from "../../../components/POS/POSHeader";
import ProductGrid from "../../../components/POS/ProductGrid";
import POSSidebar from "../../../components/POS/POSSidebar";
import POSActionRail from "./POSActionRail";
import { CategoryChipsBar, CategorySection } from "./CategoryPanels";

type HeaderProps = {
  onAddItem?: () => void;
  search: string;
  setSearch: (value: string) => void;
  onScan: (value: string) => void;
  scanInputRef: RefObject<HTMLInputElement | null>;
};
type GridProps = Omit<ComponentProps<typeof ProductGrid>, "loading">;
type CategoryProps = ComponentProps<typeof CategorySection>;
type RailProps = ComponentProps<typeof POSActionRail>;
type SidebarProps = Omit<ComponentProps<typeof POSSidebar>, "variant" | "onClose">;

type CatalogProps = {
  header: HeaderProps;
  grid: GridProps;
  loading: boolean;
};

// Search box + product grid: the middle column of the side-by-side layouts.
function CatalogColumn({ header, grid, loading }: CatalogProps) {
  return (
    <main className="flex min-w-0 flex-1 flex-col p-2">
      <POSHeader {...(header as ComponentProps<typeof POSHeader>)} />
      <div className="min-h-0 flex-1 overflow-y-auto px-0 py-4">
        <ProductGrid {...grid} loading={loading} />
      </div>
    </main>
  );
}

type WideProps = CatalogProps & {
  /** Desktop draws the layout at 125% and scales it to 0.8; tablet landscape is real size. */
  scaled: boolean;
  actionRail: RailProps;
  categories: CategoryProps;
  sidebar: SidebarProps;
};

/**
 * Side-by-side layout: action rail, products, categories, cart panel.
 * scaled = desktop (cart panel full width); not scaled = tablet landscape
 * (1024-1199px, narrower always-visible cart panel).
 */
export function POSWideLayout({ scaled, actionRail, categories, sidebar, ...catalog }: WideProps) {
  return (
    <div
      className={scaled ? "flex" : "flex h-full min-h-0"}
      style={
        scaled
          ? { height: "125vh", transform: "scale(0.8)", transformOrigin: "top left", width: "125vw" }
          : undefined
      }
    >
      <POSActionRail {...actionRail} />
      <CatalogColumn {...catalog} />
      <CategorySection {...categories} />
      <POSSidebar variant={scaled ? "panel" : "panel-narrow"} {...sidebar} />
    </div>
  );
}

type StackedProps = {
  header: HeaderProps;
  grid: GridProps;
  categories: CategoryProps;
  actionRail: RailProps;
  sidebar: SidebarProps;
  menuOpen: boolean;
  setMenuOpen: (open: boolean) => void;
  cartSheetOpen: boolean;
  setCartSheetOpen: (open: boolean) => void;
  cartCount: number;
  currency: string;
  totalLabel: string;
};

/**
 * Tablet portrait + mobile: products take the full width, the cart collapses
 * to a sticky bar that opens a bottom sheet; the action rail is a slide-in menu.
 */
export function POSStackedLayout({
  header,
  grid,
  categories,
  actionRail,
  sidebar,
  menuOpen,
  setMenuOpen,
  cartSheetOpen,
  setCartSheetOpen,
  cartCount,
  currency,
  totalLabel,
}: StackedProps) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center gap-2 border-b border-slate-200 bg-white px-2 py-2">
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          aria-label="Menu"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-[#081b3f] transition hover:bg-slate-100"
        >
          <Menu size={22} />
        </button>
        <span className="flex-1 truncate text-base font-bold text-[#081b3f]">POS</span>
      </div>

      <div className="border-b border-slate-200 bg-white p-2">
        <POSHeader {...(header as ComponentProps<typeof POSHeader>)} />
      </div>

      <CategoryChipsBar {...categories} />

      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-[calc(5rem+env(safe-area-inset-bottom,0px))] pt-3">
        <ProductGrid {...(grid as ComponentProps<typeof ProductGrid>)} />
      </div>

      <button
        type="button"
        onClick={() => setCartSheetOpen(true)}
        className="fixed inset-x-0 bottom-0 z-40 flex min-h-14 pb-[max(0px,env(safe-area-inset-bottom))] items-center justify-between gap-3 border-t border-slate-300 bg-[#0146AD] px-4 text-white shadow-[0_-4px_12px_rgba(0,0,0,0.18)]"
      >
        <span className="flex items-center gap-2 text-sm font-bold">
          <ShoppingCart size={20} />
          {cartCount} item{cartCount === 1 ? "" : "s"}
        </span>
        <span className="text-base font-bold">
          {currency} {totalLabel}
        </span>
        <span className="rounded-md bg-white/15 px-3 py-2 text-sm font-bold">View Cart</span>
      </button>

      {menuOpen && (
        <div className="fixed inset-0 z-[80] flex">
          <div className="h-full">
            <POSActionRail {...actionRail} />
          </div>
          <div className="flex-1 bg-black/40" onClick={() => setMenuOpen(false)} />
        </div>
      )}

      {cartSheetOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end">
          <div className="flex-1 bg-black/40" onClick={() => setCartSheetOpen(false)} />
          <div className="flex h-[85vh] w-full flex-col rounded-t-2xl bg-white shadow-[0_-8px_30px_rgba(0,0,0,0.25)]">
            <POSSidebar variant="sheet" onClose={() => setCartSheetOpen(false)} {...sidebar} />
          </div>
        </div>
      )}
    </div>
  );
}
