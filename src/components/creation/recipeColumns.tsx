import type { Column } from "../Billing/NormalTable";

// Enriched at the page level (RecipePage.tsx) — Recipe itself only carries
// product_id (see services/inventory/recipeService.ts), product_name/code
// are looked up client-side against the product list and merged in before
// this table ever sees the row.
export type RecipeRow = {
  id: number;
  product_id: number;
  product_name: string;
  product_code: string;
  yield_qty: number;
  instructions?: string;
  items: { id: number; raw_material_id: number; quantity: number; unit?: string }[];
};

export const recipeColumns: Column<RecipeRow>[] = [
  {
    key: "product_name",
    label: "FINISHED PRODUCT",
    render: (row) => <span className="font-medium">{row.product_name}</span>,
  },
  {
    key: "product_code",
    label: "CODE",
    render: (row) => <span className="text-xs text-gray-500">{row.product_code || "-"}</span>,
  },
  {
    key: "yield_qty",
    label: "YIELD QTY",
    render: (row) => <span>{row.yield_qty}</span>,
  },
  {
    key: "ingredient_count",
    label: "INGREDIENTS",
    render: (row) => (
      <span className="rounded bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700">
        {row.items?.length || 0} item{row.items?.length === 1 ? "" : "s"}
      </span>
    ),
  },
  {
    key: "status",
    label: "STATUS",
    // Recipe has no is_active flag on the backend (models/inventory/
    // recipe_model.py) — every saved row is usable. "Active" here means
    // "has at least one ingredient line", the only thing that actually
    // gates whether backflush_recipe_stock does anything for this recipe.
    render: (row) =>
      row.items?.length ? (
        <span className="rounded bg-green-50 px-2 py-0.5 text-xs font-medium text-green-700">
          Active
        </span>
      ) : (
        <span className="rounded bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700">
          Incomplete
        </span>
      ),
  },
];
