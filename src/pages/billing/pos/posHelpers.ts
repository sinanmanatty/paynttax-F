import { todayLocalDate } from "../../../utils/localDate";

export const normalizeText = (value: any) =>
  String(value || "")
    .trim()
    .toLowerCase();
export const POS_HOLDS_STORAGE_KEY = "paynttax_pos_holds";
export const POS_GRID_LAYOUT_STORAGE_KEY = "paynttax_pos_grid_layout";
export const todayISO = () => todayLocalDate();
export const extractRows = (response: any) => {
  const data = response?.data?.data ?? response?.data ?? [];

  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(data?.rows)) return data.rows;
  if (Array.isArray(data?.data)) return data.data;

  return [];
};

export const getCategoryName = (category: any) =>
  category?.name ??
  category?.category_name ??
  category?.label ??
  category?.title ??
  "";

export const getCategoryId = (value: any) =>
  value?.category_id ?? value?.categoryId ?? value?.category?.id ?? null;

export const isSameCategory = (left: any, right: any) =>
  normalizeText(left) === normalizeText(right);

export const normalizeProduct = (product: any) => {
  const price =
    Number(
      product.price ??
        product.selling_price_exc_tax ??
        product.selling_price_inc_tax ??
        product.min_selling_rate ??
        product.max_selling_rate ??
        product.sales_price ??
        product.sale_price ??
        product.rate ??
        product.mrp ??
        product.purchase_cost ??
        0,
    ) || 0;

  return {
    ...product,
    id: product.id,
    name: product.name ?? product.product_name ?? product.item_name ?? "",
    product_name:
      product.product_name ?? product.name ?? product.item_name ?? "",
    product_code: product.product_code ?? product.code ?? "",
    price,
    category_id: getCategoryId(product),
    category:
      product.category_name ??
      product.categoryName ??
      product.category?.name ??
      product.category?.category_name ??
      product.category ??
      "",
    unit: product.unit_name ?? product.unit ?? "Nos",
    // Tax Master first (the product's default sales tax rate is the authoritative one; the stored
    // sale_tax_percent can be stale after a Tax Master rate change).
    tax_pct:
      Number(
        (product.default_sales_tax_id ? product.default_sales_tax_rate : undefined) ??
          product.sale_tax_percent ??
          product.tax_pct ??
          product.tax_rate ??
          product.vat ??
          0,
      ) || 0,
  };
};

// Raw Materials are purchase/stock-only: assert_no_raw_material_items rejects
// them server-side on create_invoice, so they must never reach the POS grid or
// cart (same exclusion as ProductSearchInput.tsx on the sales side).
export const isRawMaterial = (product: any) =>
  String(product.item_type || "product").toLowerCase() === "raw_material";
