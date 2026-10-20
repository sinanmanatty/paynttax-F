import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import test from "node:test";
import ts from "typescript";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
const require = createRequire(import.meta.url);
function load(file, imports = {}) {
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(readFileSync(new URL(file, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText, { module, exports: module.exports, document: {body: {}}, require: (name) => imports[name] || require(name) });
  return module.exports;
}
const offer = load("./HistoricalOfferDetails.tsx", {
  "../POS/CommonModal": { __esModule: true, default: () => null },
});
const saved = { snapshot: { campaign_name: "Original offer", promotion_type: "BUY_X_GET_Y",
  buy_quantity: 2, reward_quantity: 1, is_reward: true, is_free: true } };
test("arrow opens the saved offer dialog", () => {
  let open = false;
  const component = load("./HistoricalOfferDetails.tsx", {
    react: { ...React, useState: () => [open, (value) => {open = value;}] },
    "react-dom": { createPortal: (node) => node },
    "../POS/CommonModal": { __esModule: true, default: "dialog" },
  }).default;
  const tree = component({value:saved});
  tree.props.children[0].props.onClick();
  assert.equal(open, true);
  const dialog = component({value:saved}).props.children[1];
  assert.equal(dialog.props.children.props.value, saved);
});
test("saved details render without any active campaign or fabricated missing values", () => {
  const html = renderToStaticMarkup(React.createElement(offer.HistoricalOfferContent, { value: saved }));
  assert.match(html, /Original offer/);
  assert.match(html, /Buy quantity/);
  assert.match(html, /Reward quantity per application/);
  assert.doesNotMatch(html, /Eligible|Apply Offer|Current Qty/);
  assert.equal(renderToStaticMarkup(React.createElement(offer.default, {value: null})), "");
  assert.match(renderToStaticMarkup(React.createElement(offer.default, {value: saved})), /Historical offer details/);
  assert.match(renderToStaticMarkup(React.createElement(offer.HistoricalOfferContent, {value: {unavailable:true}})), /unavailable/);
});
test("Sales details hide only requested fields, mark rewards, and preserve totals", () => {
  const Component = load("./ReportExpandedDetails.tsx", {
    "../../i18n": { useLanguage: () => ({t: (text) => text}) },
    "../inventory/InventoryUnitSummary": { __esModule: true, default: () => null },
    "./HistoricalOfferDetails": offer,
  }).default;
  const item = {srNo:"01", itemName:"Product", barcode:"123", barcodeSource:"manual", itemCode:"P1",
    appliedRate:"0", offer:"old", offerType:"BUY", promotionStatus:"FREE", netAmount:"55.00", historicalOffer:saved};
  const html = renderToStaticMarkup(React.createElement(Component, {row:{salesNo:"INV1", details:[item, {...item, historicalOffer:null}]}, activeTab:"details", onTabChange() {}}));
  for (const label of ["BARCODE", "BARCODE SOURCE", "ITEM CODE", "APPLIED RATE", "OFFER TYPE", "PROMOTION STATUS"])
    assert.ok(!html.includes(`>${label}<`));
  assert.match(html, /OFFER DETAILS/);
  assert.equal((html.match(/bg-blue-50/g) || []).length, 1);
  assert.match(html, /110.00/);
  assert.equal((html.match(/aria-label="Historical offer details"/g) || []).length, 1);
});

test("Sales Return details hide metadata while preserving financial cells and totals", () => {
  const Component = load("./ReportExpandedDetails.tsx", {
    "../../i18n": { useLanguage: () => ({t: (text) => text}) },
    "../inventory/InventoryUnitSummary": { __esModule: true, default: () => null },
    "./HistoricalOfferDetails": offer,
  }).default;
  const item = {srNo:"01", itemName:"Rice", itemCode:"P1", barcode:"123", barcodeSource:"manual",
    quantity:"1", rateExcl:"10.00", rateIncl:"10.50", grossAmount:"10.00", discount:"0.00",
    rate:"10.00", netValue:"10.00", tax:"5%", taxAmount:"0.50", netAmount:"10.50",
    taxableBase:10, isTaxOnMargin:false};
  const render = (row) => renderToStaticMarkup(React.createElement(Component,
    {row, activeTab:"details", onTabChange() {}}));
  const html = render({salesReturnNo:"RET1", details:[item, item]});
  for (const label of ["ITEM CODE", "BARCODE", "BARCODE SOURCE", "TAXABLE BASE", "IS TAX ON MARGIN"])
    assert.ok(!html.includes(`>${label}<`));
  for (const label of ["SR NO", "ITEM NAME", "QUANTITY", "RATE EXCL", "RATE INCL", "GROSS AMOUNT",
    "DISCOUNT", "RATE", "NET VALUE", "TAX", "TAX AMOUNT", "NET AMOUNT"])
    assert.ok(html.includes(`>${label}<`));
  assert.match(html, /21.00/);
  assert.match(html, /1.00/);
  assert.doesNotMatch(html, /OFFER DETAILS/);
  assert.match(render({purchaseReturnNo:"PR1", details:[item]}), /TAXABLE BASE/);
});
