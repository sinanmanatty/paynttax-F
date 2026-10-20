import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import test from "node:test";
import ts from "typescript";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

function load(relative, overrides = {}) {
  const url = new URL(relative, import.meta.url);
  const code = ts.transpileModule(readFileSync(url, "utf8"), { compilerOptions: {
    module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022,
  } }).outputText;
  const module = { exports: {} };
  const requireFromFile = createRequire(url);
  vm.runInNewContext(code, { module, exports: module.exports,
    require: (name) => overrides[name] || requireFromFile(name) });
  return module.exports;
}
const { SalesReturnQuantityInfo } = load("./salesReturnQuantities.tsx");
const { clampReturnQuantity } = load("../../services/billing/salesReturnQuantities.ts");

test("return quantity is limited to remaining and supports fractional units", () => {
  assert.equal(clampReturnQuantity(1, .5), .5);
  assert.equal(clampReturnQuantity(.25, .5), .25);
  assert.equal(clampReturnQuantity(-1, .5), 0);
  assert.equal(clampReturnQuantity(1, 0), 0);
});

test("original, previously returned, and remaining quantities display separately", () => {
  const html = renderToStaticMarkup(React.createElement(SalesReturnQuantityInfo, {
    original_qty: 1, returned_qty: .5, remaining_qty: .5,
  }));
  assert.match(html, /Original 1/);
  assert.match(html, /Returned 0.5/);
  assert.match(html, /Remaining 0.5/);
});

test("source mapping retains server quantity bounds and historical pricing", async () => {
  const { loadSalesReturnFromSource } = load("../../services/billing/Mergesalesreturnsources .ts", {
    "./salesReturnService": { getSalesReturnFromSource: async () => ({ data: { data: {
      source_type: "invoice", source_id: 4,
      items: [{ product_id: 2, product_name: "Rice", qty: .5, original_qty: 1,
        returned_qty: .5, remaining_qty: .5, rate: 99, tax_pct: 5, source_invoice_item_id: 6 }],
    } } }) },
  });
  const source = await loadSalesReturnFromSource("invoice", 4);
  const item = source.items[0];
  assert.equal(item.original_qty, 1);
  assert.equal(item.returned_qty, .5);
  assert.equal(item.remaining_qty, .5);
  assert.equal(item.qty, .5);
  assert.equal(item.rate, 99);
  assert.equal(item.tax_pct, 5);
  assert.equal(item.source_invoice_item_id, 6);
});
