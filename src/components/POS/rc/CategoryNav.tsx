import {
  LayoutGrid,
  UtensilsCrossed,
  GlassWater,
  Popcorn,
  BadgePercent,
  Package,
  Zap,
  Star,
  Flame,
} from "lucide-react";

import type { MenuSection } from "../../../services/billing/restaurantMenuService";

export type ActiveCategory = number | string;

export type CategoryTab = {
  id: ActiveCategory;
  name: string;
};

type Props = {
  categories: { id: number; name: string }[];
  activeCategoryId: ActiveCategory;
  onSelect: (id: ActiveCategory) => void;
  hasCombos?: boolean;
  favoritesCount?: number;
  sections?: MenuSection[];
};

// Icons matched by keyword against the tenant's real category name
// (Food/Drinks/Snacks/Special/Combos/... come from getCategories(), not
// hardcoded) -- falls back to a generic package icon for anything that
// doesn't match a known keyword.
function iconFor(name: string) {
  const n = name.toLowerCase();
  if (n.includes("drink") || n.includes("beverage") || n.includes("coffee") || n.includes("tea")) return GlassWater;
  if (n.includes("snack") || n.includes("bakery")) return Popcorn;
  if (n.includes("special") || n.includes("offer") || n.includes("discount")) return BadgePercent;
  if (n.includes("combo")) return UtensilsCrossed;
  if (n.includes("quick")) return Zap;
  if (n.includes("food")) return UtensilsCrossed;
  return Package;
}

// Colors follow the reference design: red=food, green=drinks, brown=snacks,
// purple=special, orange=combos, teal=quick.
function iconColorFor(name: string) {
  const n = name.toLowerCase();
  if (n.includes("drink") || n.includes("beverage") || n.includes("coffee") || n.includes("tea")) return "text-emerald-500";
  if (n.includes("snack") || n.includes("bakery")) return "text-amber-700";
  if (n.includes("special") || n.includes("offer") || n.includes("discount")) return "text-purple-500";
  if (n.includes("combo")) return "text-orange-500";
  if (n.includes("quick")) return "text-teal-500";
  if (n.includes("food")) return "text-red-500";
  return "text-slate-400";
}

export default function CategoryNav({
  categories,
  activeCategoryId,
  onSelect,
  hasCombos = true,
  favoritesCount,
  sections = [],
}: Props) {
  return (
    <nav className="flex min-h-0 flex-row gap-1 overflow-x-auto px-1 py-1 [scrollbar-width:none] sm:h-full sm:flex-1 sm:flex-col sm:gap-0 sm:overflow-x-hidden sm:overflow-y-auto sm:px-0 [&>button]:shrink-0 [&>button]:whitespace-nowrap [&>button]:rounded-full [&>button]:px-3 [&>button]:py-2 sm:[&>button]:rounded-none sm:[&>button]:px-4 sm:[&>button]:py-2.5">
      {/* 1. All Items */}
      <button
        type="button"
        onClick={() => onSelect("all")}
        className={`flex items-center gap-2.5 px-4 py-2.5 text-left text-sm font-bold transition ${
          activeCategoryId === "all"
            ? "bg-[#0D47A1] text-white"
            : "text-[#081b3f] hover:bg-slate-50"
        }`}
      >
        <LayoutGrid
          size={18}
          className={
            activeCategoryId === "all" ? "text-white" : "text-blue-600"
          }
        />
        All Items
      </button>

      {/* 2. Favorites */}
      <button
        type="button"
        onClick={() => onSelect("favorites")}
        className={`flex items-center justify-between px-4 py-2.5 text-left text-sm font-bold transition ${
          activeCategoryId === "favorites"
            ? "bg-[#0D47A1] text-white"
            : "text-[#081b3f] hover:bg-slate-50"
        }`}
      >
        <span className="flex items-center gap-2.5">
          <Star
            size={18}
            className={
              activeCategoryId === "favorites"
                ? "fill-white text-white"
                : "fill-amber-400 text-amber-500"
            }
          />
          Favorites
        </span>
        {typeof favoritesCount === "number" && favoritesCount > 0 && (
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
              activeCategoryId === "favorites"
                ? "bg-white/20 text-white"
                : "bg-amber-100 text-amber-800"
            }`}
          >
            {favoritesCount}
          </span>
        )}
      </button>

      {/* 3. Popular */}
      <button
        type="button"
        onClick={() => onSelect("popular")}
        className={`flex items-center justify-between px-4 py-2.5 text-left text-sm font-bold transition ${
          activeCategoryId === "popular"
            ? "bg-[#0D47A1] text-white"
            : "text-[#081b3f] hover:bg-slate-50"
        }`}
      >
        <span className="flex items-center gap-2.5">
          <Flame
            size={18}
            className={
              activeCategoryId === "popular"
                ? "text-white"
                : "text-rose-500"
            }
          />
          Popular
        </span>
      </button>

      {/* 4. Combos */}
      {hasCombos && (
        <button
          type="button"
          onClick={() => onSelect("combos")}
          className={`flex items-center gap-2.5 px-4 py-2.5 text-left text-sm font-bold transition ${
            activeCategoryId === "combos"
              ? "bg-[#0D47A1] text-white"
              : "text-[#081b3f] hover:bg-slate-50"
          }`}
        >
          <UtensilsCrossed
            size={18}
            className={
              activeCategoryId === "combos"
                ? "text-white"
                : "text-orange-500"
            }
          />
          Combos
        </button>
      )}

      {/* 5. Custom Menu Sections (or fallback categories) */}
      {sections && sections.length > 0 ? (
        sections
          .filter((s) => s.is_active)
          .map((sec) => {
            const Icon = iconFor(sec.section_name);
            const tabId = `sec-${sec.id}`;
            const active = activeCategoryId === tabId;
            return (
              <button
                key={tabId}
                type="button"
                onClick={() => onSelect(tabId)}
                className={`flex items-center gap-2.5 px-4 py-2.5 text-left text-sm font-bold transition ${
                  active ? "bg-[#0D47A1] text-white" : "text-[#081b3f] hover:bg-slate-50"
                }`}
              >
                <Icon size={18} className={active ? "text-white" : iconColorFor(sec.section_name)} />
                <span className="truncate">{sec.section_name}</span>
              </button>
            );
          })
      ) : (
        categories.map((cat) => {
          const Icon = iconFor(cat.name);
          const active = activeCategoryId === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelect(cat.id)}
              className={`flex items-center gap-2.5 px-4 py-2.5 text-left text-sm font-bold transition ${
                active ? "bg-[#0D47A1] text-white" : "text-[#081b3f] hover:bg-slate-50"
              }`}
            >
              <Icon size={18} className={active ? "text-white" : iconColorFor(cat.name)} />
              <span className="truncate">{cat.name}</span>
            </button>
          );
        })
      )}
    </nav>
  );
}
