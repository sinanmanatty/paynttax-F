import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { webcrypto } from "node:crypto";
import vm from "node:vm";
import test from "node:test";
import ts from "typescript";

const source = readFileSync(new URL("./bundleCart.ts", import.meta.url), "utf8");
const module = { exports: {} };
vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText,
  { module, exports: module.exports, crypto: webcrypto });
const { prepareBundleComponents, bundlePriceScale } = module.exports;
const bundle = { id: 1, name: "GROCERY-COMBO-01", barcode: "CB-000001", price: 150,
  items: [{ product_id: 9, qty: 1 }, { product_id: 18, qty: 1 }] };
const products = [{ id: 9, name: "Rice", selling_price_exc_tax: 110 },
  { id: 18, name: "Oil", selling_price_exc_tax: 140 }];
const noBatch = async () => ({ action: "none", batches: [] });
test("complete combo returns two rows, allocated 66 + 84, separate scan identities", async () => {
  const a = await prepareBundleComponents(bundle, products, noBatch);
  const b = await prepareBundleComponents(bundle, products, noBatch);
  assert.equal(a.length, 2);
  assert.equal(a[0].rate, 66);
  assert.equal(a[1].rate, 84);
  assert.equal(a.reduce((s, r) => s + r.qty * r.rate, 0), 150);
  assert.equal(a[0].bundle_instance_id, a[1].bundle_instance_id);
  assert.notEqual(a[0].bundle_instance_id, b[0].bundle_instance_id);
});
test("uneven combo ratio sends rates rounded to 4 decimals, like the server allocation", async () => {
  // 150 / 181 is not a short decimal. The sale API rejects a rate with more
  // than 6 decimal places before it reprices the combo, so the preview rate
  // must already be rounded the way the server rounds it (_round4).
  const uneven = { ...bundle, items: [{ product_id: 1, qty: 2 }, { product_id: 2, qty: 250 }, { product_id: 3, qty: 6 }] };
  const items = [{ id: 1, name: "Biscuit", selling_price_exc_tax: 10 },
    { id: 2, name: "Tea", selling_price_exc_tax: 0.5 }, { id: 3, name: "Eggs", selling_price_exc_tax: 6 }];
  const lines = await prepareBundleComponents(uneven, items, noBatch);
  assert.deepEqual(Array.from(lines, (l) => l.rate), [8.2873, 0.4144, 4.9724]);
  // POS builds its combo lines itself; it must use the same rounded helper.
  const pos = readFileSync(new URL("../../pages/billing/pos.tsx", import.meta.url), "utf8");
  assert.match(pos, /const price = bundleAllocatedRate\(/);
});
test("missing component and failed second batch resolution never publish partial rows", async () => {
  await assert.rejects(prepareBundleComponents(bundle, products.slice(0, 1), noBatch), /no longer available/);
  for (const action of ["prompt", "block"]) {
    let published = [];
    await assert.rejects(async () => { published = await prepareBundleComponents(bundle, products,
      async (id) => id === 9 ? { action: "auto", batches: [{ id: 1, batch_no: "A" }] } : { action, batches: [] }); }, /not added/);
    assert.equal(published.length, 0);
  }
});
test("auto batch retained; free price supported; serialized components fail closed", async () => {
  const lines = await prepareBundleComponents(bundle, products, async () => ({ action: "auto", batches: [{ id: 4, batch_no: "B" }] }));
  assert.equal(lines[0].batch.id, 4);
  assert.equal(bundlePriceScale(0, 250), 0);
  await assert.rejects(prepareBundleComponents(bundle, [{ ...products[0], tracking_mode: "serial" }, products[1]], noBatch), /unit selection/);
});
test("Billing and POS wiring preserves scan and product creation contracts", () => {
  const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
  const table = read("../../components/Billing/ProductTable.tsx");
  assert.match(table, /getBundleByBarcode\(code.trim\(\)\)/);
  assert.match(table, /getBatchByBarcode\(code\)/);
  assert.match(table, /findProductByBarcode\(code\)/);
  assert.match(table, /onBarcode=\{type === "billing"/);
  const header = read("../../components/POS/POSHeader.tsx");
  assert.match(header, /e.key !== "Enter"/);
  assert.match(header, /onScan\(value\)/);
  assert.match(header, /onClick=\{onAddItem\}/);
  assert.match(read("../../pages/billing/pos.tsx"), /onAddItem=\{handleOpenCreateItem\}/);
});
