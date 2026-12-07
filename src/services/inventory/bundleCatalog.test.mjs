import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import test from "node:test";
import ts from "typescript";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const nodeRequire = createRequire(import.meta.url);
function compile(source, context = {}) {
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022,
  } }).outputText, { module, exports: module.exports, require: nodeRequire, ...context });
  return module.exports;
}
const { searchActiveBundles, COMBOS_CATEGORY_KEY } = compile(read("./bundleCatalog.ts"));
const bundle = { id: 1, name: "GROCERY-COMBO-01", barcode: "CB-000001", price: 150,
  is_active: true, items: [{ product_id: 9, qty: 1 }, { product_id: 18, qty: 1 }] };
const products = [{ id: 9, name: "Rice", price: 110, stock: 10 }, { id: 18, name: "Oil", price: 140, stock: 10 }];
const pos = read("../../pages/billing/pos.tsx");

test("catalog shows active combos and searches name or barcode", () => {
  const bundles = [bundle, { ...bundle, id: 2, is_active: false }];
  assert.equal(searchActiveBundles(bundles, "").length, 1);
  assert.equal(searchActiveBundles(bundles, " cb-000001 ")[0].id, 1);
  assert.equal(searchActiveBundles(bundles, "grocery")[0].id, 1);
  assert.equal(searchActiveBundles(bundles, "absent").length, 0);
  assert.notEqual(COMBOS_CATEGORY_KEY, "Combos");
});

test("grid renders one combo card alongside ordinary products or on its own", () => {
  const variants = compile(read("../../utils/productVariants.ts"));
  const Grid = compile(read("../../components/POS/ProductGrid.tsx"), { require: (name) => {
    if (name.endsWith("productVariants")) return variants;
    if (name === "./VariantPickerModal") return { __esModule: true, default: () => null };
    if (name.endsWith("utils/currency")) return { currencyCode: () => "INR", formatMoney: (v) => Number(v || 0).toFixed(2) };
    return nodeRequire(name);
  } }).default;
  for (const items of [[], products]) {
    const html = renderToStaticMarkup(React.createElement(Grid, {
      products: items, bundles: [bundle], layout: "normal", addToCart() {}, onEditProduct() {}, onAddBundle() {},
    }));
    assert.equal((html.match(/title="Add GROCERY-COMBO-01 combo to cart"/g) || []).length, 1);
    assert.match(html, /CB-000001/);
    assert.match(html, /INR 150.00/);
    assert.doesNotMatch(html, /No items found/);
    if (items.length) assert.match(html, /Add Rice to cart/);
  }
});

function insertion(resolveBatchForSale, catalog = products) {
  const latestCart = { current: [] };
  const errors = [];
  const start = pos.indexOf("  const addBundleToCart = async");
  const end = pos.indexOf("  const handleBundleCard", start);
  const { add } = compile(`${pos.slice(start, end)}\nexport const add = addBundleToCart;`, {
    productsForPos: catalog, latestCart,
    getUnsellableReason: () => null, isStockTracked: () => true,
    resolveBatchForSale: async (id) => ({ data: { data: await resolveBatchForSale(id) } }),
    bundlePriceScale: (price, total) => price / total,
    makeLineKey: (id, batch) => `${id}:${batch}`,
    toast: { error: (message) => errors.push(message) },
    commitCartChange: (rows) => { latestCart.current = rows; },
  });
  return { add, latestCart, errors };
}

test("actual POS insertion creates two allocated rows and separate repeated instances", async () => {
  const { add, latestCart } = insertion(async () => ({ action: "none", batches: [] }));
  await Promise.all([add(bundle), add(bundle)]);
  assert.equal(latestCart.current.length, 4);
  const groups = Map.groupBy(latestCart.current, (row) => row.bundle_instance_id);
  assert.equal(groups.size, 2);
  for (const rows of groups.values()) {
    assert.equal(rows.length, 2);
    assert.equal(rows.reduce((sum, row) => sum + row.qty * row.price, 0), 150);
    assert.equal(rows[0].price, 66);
    assert.equal(rows[1].price, 84);
  }
});

test("actual POS insertion leaves cart untouched on missing component or failed batch", async () => {
  for (const resolve of [async () => ({ action: "prompt" }), async () => ({ action: "block" }), async () => { throw Error("offline"); }]) {
    const state = insertion(async (id) => id === 9 ? { action: "auto", batches: [{ id: 1 }] } : resolve());
    assert.equal(await state.add(bundle), false);
    assert.equal(state.latestCart.current.length, 0);
  }
  const missing = insertion(async () => ({ action: "none" }), products.slice(0, 1));
  assert.equal(await missing.add(bundle), false);
  assert.equal(missing.latestCart.current.length, 0);
});

test("all responsive grids share cards; card and scanner share insertion and guarded lookup", () => {
  assert.equal((pos.match(/bundles=\{visibleBundles\}/g) || []).length, 3);
  assert.equal((pos.match(/onAddBundle=\{handleBundleCard\}/g) || []).length, 3);
  assert.match(pos, /getBundleByBarcode\(bundle.barcode\)/);
  assert.match(pos, /await addBundleToCart\(current\)/);
  assert.match(pos, /await addBundleToCart\(bundle\)/);
  assert.match(pos, /selectedCategory === COMBOS_CATEGORY_KEY\) return \[\]/);
});
