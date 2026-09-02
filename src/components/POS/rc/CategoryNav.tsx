import { LayoutGrid, UtensilsCrossed, GlassWater, Popcorn, BadgePercent, Package, Zap } from "lucide-react";

export type CategoryTab = {
  id: number | "all";
  name: string;
};

type Props = {
  categories: CategoryTab[];
  activeCategoryId: number | "all";
  onSelect: (id: number | "all") => void;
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

export default function CategoryNav({ categories, activeCategoryId, onSelect }: Props) {
  return (
    <nav className="flex h-full min-h-0 flex-1 flex-col overflow-y-auto">
      <button
        type="button"
        onClick={() => onSelect("all")}
        className={`flex items-center gap-3 px-4 py-3.5 text-left text-sm font-bold transition ${
          activeCategoryId === "all"
            ? "bg-[#0D47A1] text-white"
            : "text-[#081b3f] hover:bg-slate-50"
        }`}
      >
        <LayoutGrid size={20} className={activeCategoryId === "all" ? "text-white" : "text-blue-600"} />
        All
      </button>

      {categories.map((cat) => {
        const Icon = iconFor(cat.name);
        const active = activeCategoryId === cat.id;
        return (
          <button
            key={cat.id}
            type="button"
            onClick={() => onSelect(cat.id)}
            className={`flex items-center gap-3 px-4 py-3.5 text-left text-sm font-bold transition ${
              active ? "bg-[#0D47A1] text-white" : "text-[#081b3f] hover:bg-slate-50"
            }`}
          >
            <Icon size={20} className={active ? "text-white" : iconColorFor(cat.name)} />
            {cat.name}
          </button>
        );
      })}
    </nav>
  );
}
