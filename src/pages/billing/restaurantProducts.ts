import { getCategoryId } from "../../utils/catalogRows";

export const normalizeProduct = (product: any) => {
  const price =
    Number(
      product.price ??
        product.selling_price_exc_tax ??
        product.selling_price_inc_tax ??
        product.min_selling_rate ??
        product.sales_price ??
        product.sale_price ??
        product.rate ??
        product.mrp ??
        0,
    ) || 0;

  return {
    ...product,
    id: product.id,
    name: product.name ?? product.product_name ?? product.item_name ?? "",
    product_code: product.product_code ?? product.code ?? "",
    price,
    category_id: getCategoryId(product),
    unit: product.unit_name ?? product.unit ?? "Nos",
    tax_pct: Number(product.sale_tax_percent ?? product.tax_pct ?? product.tax_rate ?? 0) || 0,
    // Backend's live stock field is stock_qty (repository/inventory/
    // productRepository.py), null when not inventory-tracked -- normalize
    // to .stock, the field name every isOutOfStock/getStockStatus helper
    // in this codebase (ProductCatalog.tsx, pos.tsx, WaiterOrderScreen.tsx)
    // actually reads. Without this every tracked product silently read as
    // 0 stock and showed permanently "Out of stock" (2026-09-08 fix).
    stock: product.stock_qty ?? product.stock ?? 0,
  };
};
