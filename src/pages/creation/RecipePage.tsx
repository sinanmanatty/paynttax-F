import CreationListPage from "../../components/creation/CreationListPage";
import type { CreationListPageConfig } from "../../components/creation/CreationListPage";
import RecipeForm from "../../components/creation/RecipeForm";
import type { RecipeFormState } from "../../components/creation/RecipeForm";
import { recipeColumns, type RecipeRow } from "../../components/creation/recipeColumns";
import {
  getRecipes,
  createRecipe,
  updateRecipe,
  deleteRecipe,
  type Recipe,
} from "../../services/inventory/recipeService";
import { getAllProducts } from "../../services/inventory/productService";
import { getResponseList } from "../../utils/apiResponse";

// CreationListPage's default handleSubmit only ever surfaces
// error?.response?.data?.detail (the axios-error shape every real API
// failure has) — a plain `throw new Error(...)` would fall through to its
// generic "Something went wrong" fallback. Mimicking that shape here is
// how client-side validation gets its actual message in front of the user
// without forking handleSubmit for this one page.
function validationError(message: string) {
  return { response: { data: { detail: message } } };
}

// Recipe rows only carry product_id (services/inventory/recipeService.ts,
// mirrors the backend's RecipeResponse) — enrich with product name/code
// for the list table by cross-referencing the product list once per load.
const getRecipesWithProductInfo = async (): Promise<RecipeRow[]> => {
  const [recipesRes, productsRes] = await Promise.all([getRecipes(), getAllProducts()]);
  const recipes = getResponseList<Recipe>(recipesRes);
  const products = getResponseList<any>(productsRes);
  const productMap = new Map(products.map((p) => [p.id, p]));

  return recipes.map((r) => {
    const product = productMap.get(r.product_id);
    return {
      ...r,
      product_name: product?.name ?? product?.product_name ?? `Product #${r.product_id}`,
      product_code: product?.code ?? product?.product_code ?? "-",
    } as RecipeRow;
  });
};

const buildRecipePayload = (formData: RecipeFormState | null) => {
  if (!formData) throw validationError("Fill out the recipe form first");
  if (!formData.product_id) {
    throw validationError("Select the finished product this recipe produces");
  }

  const items = formData.ingredients
    .filter((row) => row.raw_material_id && row.quantity > 0)
    .map((row) => ({
      ...(row.id ? { id: row.id } : {}),
      raw_material_id: row.raw_material_id as number,
      quantity: row.quantity,
      unit: row.unit || undefined,
    }));

  if (!items.length) {
    throw validationError("Add at least one ingredient with a raw material selected and quantity greater than 0");
  }

  return {
    product_id: formData.product_id,
    yield_qty: formData.yield_qty || 1,
    instructions: formData.instructions || undefined,
    items,
  };
};

const config: CreationListPageConfig<RecipeRow> = {
  breadcrumbType: "recipe",
  entityLabel: "Recipe",
  columns: recipeColumns,
  getAll: getRecipesWithProductInfo,
  create: createRecipe,
  update: updateRecipe,
  remove: deleteRecipe,
  FormComponent: RecipeForm,
  buildPayload: buildRecipePayload,
};

export default function RecipePage() {
  return <CreationListPage<RecipeRow> config={config} />;
}
