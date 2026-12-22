import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import test from "node:test";
import ts from "typescript";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

function load(relative, base = import.meta.url) {
  const url = new URL(relative, base);
  const code = ts.transpileModule(readFileSync(url, "utf8"), { compilerOptions: {
    module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022,
  } }).outputText;
  const module = { exports: {} };
  const requireFromFile = createRequire(fileURLToPath(url));
  const require = (name) => {
    if (!name.startsWith(".")) return requireFromFile(name);
    if (/\.[cm]?[jt]sx?$/.test(name)) return load(name, url);
    const extension = existsSync(fileURLToPath(new URL(`${name}.ts`, url))) ? ".ts" : ".tsx";
    return load(`${name}${extension}`, url);
  };
  // Components read the company currency from storage; these tests render an Indian company.
  const localStorage = { getItem: (key) => (key === "tenantCurrency" ? '{"tenant":null,"code":"INR"}' : null) };
  vm.runInNewContext(code, { module, exports: module.exports, require, localStorage });
  return module.exports;
}
const { setOfferApplied, selectedPreviewRewardLines, promotionRequestLines, offerPreviewKey, previewPrice } = load("./promotionSelection.ts");
const { default: Panel, OfferBenefit, OfferDetails, OfferTitle } = load("../../components/Billing/CartPromotionPanel.tsx");
const { POSOfferList } = load("../../components/POS/POSOfferPopover.tsx");
const { offersForProduct } = load("../../components/Billing/productOfferMatches.ts");
const { default: ProductOfferIndicator } = load("../../components/Billing/ProductOfferIndicator.tsx");
const { default: CartItemCard } = load("../../components/POS/CartItemCard.tsx");
const { splitComponents } = load("../../components/Billing/taxComponentPreview.ts");
const { BillingRewardRow, POSRewardCard } = load("../../components/Billing/PromotionRewardPreview.tsx");

test("authoritative reward previews render separately and track independent decline", () => {
  const reward = (campaignId, productId) => ({
    preview_key: `reward:${campaignId}:${productId}:0`, preview_only: true,
    campaign_id: campaignId, promotion_type: "BUY_X_GET_Y", product_id: productId,
    name: `Reward ${productId}`, product_code: `R${productId}`, unit: "Nos", qty: 1,
    rate: 100, normal_rate: 100, original_amount: 100,
    promotion_discount_amount: 100, final_amount: 0,
    discount_pct: 100, tax_pct: 0, is_reward: true, is_free: true,
    promotion_snapshot: { campaign_name: `Offer ${campaignId}` },
  });
  const first = reward(1, 21);
  const second = reward(2, 22);
  const previews = [
    { campaign_id: 1, selected: true, reward_lines: [first, first] },
    { campaign_id: 2, selected: true, reward_lines: [second] },
  ];
  assert.deepEqual(selectedPreviewRewardLines(previews, []).map((line) => line.preview_key),
    [first.preview_key, second.preview_key]);
  assert.deepEqual(selectedPreviewRewardLines(previews, [1]).map((line) => line.preview_key), [second.preview_key]);
  const row = renderToStaticMarkup(React.createElement(BillingRewardRow, { line: first, taxAmount: 0, total: 0 }));
  const card = renderToStaticMarkup(React.createElement(POSRewardCard, { line: second, taxAmount: 0, total: 0 }));
  for (const html of [row, card]) {
    assert.match(html, /FREE/);
    assert.match(html, /line-through|<s /);
    assert.match(html, /Preview only/);
    assert.doesNotMatch(html, /type="number"|Delete|Pay/);
  }
  assert.match(row, /data-preview-reward="reward:1:21:0"/);
  assert.match(card, /data-preview-reward="reward:2:22:0"/);
});

test("preview display remains outside submitted invoice and POS cart payloads", () => {
  const billing = readFileSync(new URL("../../pages/billing/billingPage.tsx", import.meta.url), "utf8");
  const posPayment = readFileSync(new URL("../../components/payment/POSPaymentPage.tsx", import.meta.url), "utf8");
  const table = readFileSync(new URL("../../components/Billing/ProductTable.tsx", import.meta.url), "utf8");
  assert.match(billing, /items:\s*validItems\.map\(/);
  assert.match(posPayment, /items:\s*cart\.map\(/);
  assert.match(table, /rewardDisplayLines\.map\(/);
  assert.doesNotMatch(billing, /items:\s*appliedRewardLines\.map\(/);
  assert.doesNotMatch(posPayment, /items:\s*rewardDisplayLines\.map\(/);
});

test("Billing uses product-level POS popup instead of standalone Offers panel", () => {
  const billing = readFileSync(new URL("../../pages/billing/billingPage.tsx", import.meta.url), "utf8");
  const table = readFileSync(new URL("../../components/Billing/ProductTable.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(billing, /<CartPromotionPanel\b/);
  assert.match(billing, /onToggleCartPromotion=\{toggleCartPromotion\}/);
  assert.match(table, /<ProductOfferIndicator\b/);
  assert.match(table, /rewardDisplayLines\.map\(/);
  const onToggle = () => {};
  const wrapper = ProductOfferIndicator({ productName: "Laptop", offers, declinedCampaignIds: [2], onToggle, currency: "QAR" });
  assert.equal(wrapper.type.name, "POSOfferPopover");
  assert.equal(wrapper.props.iconOnly, true);
  assert.equal(wrapper.props.triggerAriaLabel, "Offers for Laptop");
  assert.equal(wrapper.props.previews, offers);
  assert.deepEqual(wrapper.props.declinedCampaignIds, [2]);
  assert.equal(wrapper.props.onToggle, onToggle);
  assert.equal(wrapper.props.currency, "QAR");
});

test("reward previews use sales tax components and exact rounded allocation", () => {
  const components = [1, 2, 3].map((id) => ({ id, component_name: `Tax ${id}`,
    purchase_rate: id, sales_rate: 5, input_ledger_id: id + 10, output_ledger_id: id + 20 }));
  const sales = splitComponents(100, 15, components, "sales");
  assert.equal(JSON.stringify(sales.map((component) => component.component_amount)), "[33.3333,33.3333,33.3334]");
  assert.equal(JSON.stringify(sales.map((component) => component.ledger_id)), "[21,22,23]");
  assert.equal(sales.reduce((sum, component) => sum + component.component_amount, 0), 100);
  const purchase = splitComponents(100, 6, components, "purchase");
  assert.equal(JSON.stringify(purchase.map((component) => component.ledger_id)), "[11,12,13]");
  assert.equal(purchase[0].component_rate, 1);
  assert.equal(sales[0].component_rate, 5);
});

test("independent selection keeps all other choices", () => {
  let declined = [2, 4];
  declined = setOfferApplied(declined, 1, false);
  assert.equal(JSON.stringify(declined), "[2,4,1]");
  declined = setOfferApplied(declined, 1, true);
  assert.equal(JSON.stringify(declined), "[2,4]");
  assert.equal(JSON.stringify(setOfferApplied(declined, 2, false)), "[2,4]");
});

test("quantity grouping preserves allocated combo pricing identity", () => {
  const rows = promotionRequestLines([{ product_id: 1, qty: 1 }, { product_id: 1, qty: 2 },
    { product_id: 1, qty: 1, bundle_id: 5, bundle_instance_id: "combo" }]);
  assert.equal(rows.length, 2);
  assert.equal(rows.find((row) => row.preview_key === "1").qty, 3);
  assert.equal(rows.find((row) => row.preview_key === offerPreviewKey(1, 5, "combo")).qty, 1);
});

test("pricing uses server aggregate without sequential client discounts", () => {
  const result = previewPrice(22000, 0, { applies: true, normal_rate: 22000, offer_percent: 5200/22000*100 });
  assert.equal(result.rate * (1-result.discount_pct/100), 16800);
  assert.equal(previewPrice(22000, 0, { applies: false }).rate, 22000);
});

const offers = ["BUY_X_GET_Y", "PRICE_DISCOUNT", "BILL_VALUE_DISCOUNT", "BUY_X_GET_Y", "COMBO"].map((kind, index) => ({
  campaign_id: index+1, campaign_name: `Campaign ${index+1}`, promotion_type: kind,
  eligible: index !== 3, selected: index !== 3, normal_value: 22000, discount_amount: 2000, final_value: 20000,
  required_quantity: 1, required_value: 10000, buy_products: ["Laptop"], reward_product: "Charger",
  reward_discount_percent: 100, reward_quantity: 1, eligible_groups: 1,
  discount_type: index === 1 ? "PERCENTAGE" : "RATE", discount_value: index === 1 ? 10 : 2000,
  product_names: ["Laptop"], current_quantity: 1, remaining_quantity: index === 3 ? 1 : 0,
  qualification: index === 3 ? [{ product_id: 1, product_name: "Laptop", current_quantity: 1, required_quantity: 1, qualified: true },
    { product_id: 2, product_name: "Phone", current_quantity: 0, required_quantity: 1, qualified: false },
    { product_id: 3, product_name: "TV", current_quantity: 0, required_quantity: 1, qualified: false }] : [],
}));

function nodesWhere(root, matches) {
  const found = [];
  function visit(node) {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) return node.forEach(visit);
    if (matches(node)) found.push(node);
    visit(node.props?.children);
  }
  visit(root);
  return found;
}

test("Billing shows every offer as a compact collapsed row", () => {
  const html = renderToStaticMarkup(React.createElement(Panel, { previews: offers, declinedCampaignIds: [], onToggle() {}, currency: "QAR" }));
  assert.equal((html.match(/<h3/g) || []).length, 1);
  assert.equal((html.match(/aria-expanded="false"/g) || []).length, offers.length);
  assert.equal((html.match(/<button/g) || []).length, offers.length);
  assert.equal((html.match(/type="checkbox"/g) || []).length, offers.length);
  assert.match(html, /Campaign 2/);
  assert.match(html, /Campaign 3/);
  assert.match(html, /Campaign 5/);
  assert.match(html, /Buy 1 Laptop, get Charger FREE/);
  assert.match(html, /10% OFF/);
  assert.match(html, /QAR 2,000.00 OFF/);
  assert.doesNotMatch(html, /Current Qty|Normal Value|Need: Phone/);
});

test("Billing compact benefit and full details reuse existing preview fields", () => {
  assert.equal(renderToStaticMarkup(React.createElement(OfferTitle, { offer: offers[0] })), "Buy 1 Laptop, get Charger FREE");
  assert.equal(renderToStaticMarkup(React.createElement(OfferBenefit, { offer: offers[1], currency: "QAR" })), "10% OFF");
  assert.equal(renderToStaticMarkup(React.createElement(OfferBenefit, { offer: offers[0] })), "FREE");
  const html = renderToStaticMarkup(React.createElement(OfferDetails, {
    offer: offers[0], declinedCampaignIds: [], onToggle() {}, currency: "QAR",
  }));
  assert.match(html, /Current Qty: 1/);
  assert.match(html, /Required Qty: 1/);
  assert.match(html, /Remaining Qty: 0/);
  assert.match(html, /Eligible Groups: 1/);
  assert.match(html, /Reward: Charger × 1/);
  assert.match(html, /Normal Value: QAR 22,000.00/);
  assert.match(html, /Discount: QAR 2,000.00/);
  assert.match(html, /Final Value: QAR 20,000.00/);
  assert.match(html, /type="checkbox"[^>]*checked=""/);
});

test("ineligible offer remains visible and its expanded checkbox stays disabled", () => {
  const compact = renderToStaticMarkup(React.createElement(Panel, { previews: [offers[3]], declinedCampaignIds: [], onToggle() {} }));
  assert.match(compact, /Buy 1 Laptop, get Charger FREE/);
  assert.match(compact, /type="checkbox"[^>]*disabled=""/);
  assert.doesNotMatch(compact, /Phone: 0\/1|Need: Phone/);
  const details = renderToStaticMarkup(React.createElement(OfferDetails, {
    offer: offers[3], declinedCampaignIds: [], onToggle() {},
  }));
  assert.match(details, /Phone: 0\/1 ✗/);
  assert.match(details, /TV: 0\/1 ✗/);
  assert.match(details, /Need: Phone \+ TV/);
  assert.match(details, /Not Eligible/);
  assert.match(details, /type="checkbox"[^>]*disabled=""/);
});

test("Billing expanded details omit the row's checkbox", () => {
  const html = renderToStaticMarkup(React.createElement(OfferDetails, {
    offer: offers[0], declinedCampaignIds: [], onToggle() {}, showCheckbox: false,
  }));
  assert.doesNotMatch(html, /type="checkbox"|Apply Offer/);
  assert.match(html, /Current Qty: 1/);
});

test("product indicator uses preview relationships, including ineligible qualifiers", () => {
  const catalogue = [
    { ...offers[1], product_names: ["Laptop"] },
    { ...offers[3], campaign_id: 40, qualification: [
      { product_id: 1, product_name: "Laptop", qualified: true },
      { product_id: 2, product_name: "Phone", qualified: false },
    ], reward_product_id: 3 },
    { ...offers[4], qualification: [{ product_id: 2, product_name: "Phone", qualified: false }] },
  ];
  assert.deepEqual(offersForProduct(catalogue, 1, "Laptop").map((offer) => offer.campaign_id), [2, 40]);
  assert.deepEqual(offersForProduct(catalogue, 2, "Phone").map((offer) => offer.campaign_id), [40, 5]);
  assert.deepEqual(offersForProduct(catalogue, 3, "Speaker").map((offer) => offer.campaign_id), [40]);
  assert.equal(offersForProduct(catalogue, 4, "Printer").length, 0);
  assert.equal(offersForProduct(catalogue, 0, "Laptop").length, 0);
  assert.deepEqual(offersForProduct([{ ...offers[2] }], 4, "Printer").map((offer) => offer.campaign_id), [3]);
  assert.equal(offersForProduct([{ ...offers[2] }], 4, "Printer", 0).length, 0);
  const present = renderToStaticMarkup(React.createElement(ProductOfferIndicator, {
    productName: "Laptop", offers: offersForProduct(catalogue, 1, "Laptop"),
  }));
  const absent = renderToStaticMarkup(React.createElement(ProductOfferIndicator, {
    productName: "Printer", offers: offersForProduct(catalogue, 4, "Printer"),
  }));
  assert.match(present, /Offers for Laptop/);
  assert.equal(absent, "");
});

test("POS card keeps compact Offers action without permanent green offer details", () => {
  const html = renderToStaticMarkup(React.createElement(CartItemCard, {
    item: { id: 1, name: "Laptop", qty: 1, price: 22000, discount_pct: 10 }, index: 0,
    updateQty() {}, onEdit() {}, offerPreview: { applies: true, campaign_name: "Campaign 2",
      eligible_qty: 1, normal_qty: 0, normal_rate: 22000, offer_rate: 19800 },
    cartPromotionPreviews: [{ ...offers[1], product_names: ["Laptop"] }],
    declinedOfferCampaignIds: [], onToggleCartPromotion() {},
  }));
  assert.match(html, /Offers/);
  assert.doesNotMatch(html, /Offer applied:|Normal 22,000\.00 to Offer|save 2,200\.00\/unit/);
  assert.match(html, /INR 19,800\.00/);
});

test("expanded checkbox event targets only its own campaign", () => {
  const calls = [];
  const first = OfferDetails({ offer: offers[0], declinedCampaignIds: [], onToggle: (...args) => calls.push(args) });
  const inputs = nodesWhere(first, (node) => node.type === "input");
  assert.equal(inputs.length, 1);
  inputs[0].props.onChange({ target: { checked: false } });
  assert.deepEqual(calls, [[1, false]]);
  const other = OfferDetails({ offer: offers[1], declinedCampaignIds: [1], onToggle() {} });
  assert.equal(nodesWhere(other, (node) => node.type === "input")[0].props.checked, true);
});

test("existing restricted role cannot apply displayed promotions", () => {
  for (const offer of offers) {
    const html = renderToStaticMarkup(React.createElement(OfferDetails, { offer, declinedCampaignIds: [], onToggle() {}, disabled: true }));
    assert.match(html, /type="checkbox"[^>]*disabled=""/);
  }
});

test("POS list shows all offer titles and Details without permanent full detail", () => {
  const html = renderToStaticMarkup(React.createElement(POSOfferList, {
    previews: offers, declinedCampaignIds: [], onToggle() {}, onDetails() {},
  }));
  assert.equal((html.match(/type="checkbox"/g) || []).length, offers.length);
  assert.equal((html.match(/>Details<\/button>/g) || []).length, offers.length);
  assert.equal((html.match(/disabled=""/g) || []).length, 1);
  assert.match(html, /Buy 1 Laptop, get Charger FREE/);
  assert.match(html, /Campaign 2/);
  assert.match(html, /Campaign 3/);
  assert.match(html, /Campaign 5/);
  assert.doesNotMatch(html, /Current Qty|Required Qty|Normal Value|Final Value|Need: Phone/);
  const restricted = renderToStaticMarkup(React.createElement(POSOfferList, {
    previews: offers, declinedCampaignIds: [], onToggle() {}, onDetails() {}, disabled: true,
  }));
  assert.equal((restricted.match(/disabled=""/g) || []).length, offers.length);
});

test("POS Details and selection target only clicked offer", () => {
  const details = [];
  const choices = [];
  const root = POSOfferList({ previews: offers, declinedCampaignIds: [2],
    onToggle: (...args) => choices.push(args), onDetails: (id) => details.push(id) });
  const inputs = nodesWhere(root, (node) => node.type === "input");
  const buttons = nodesWhere(root, (node) => node.type === "button");
  assert.equal(inputs.length, offers.length);
  assert.equal(buttons.length, offers.length);
  assert.equal(inputs[0].props.checked, true);
  assert.equal(inputs[1].props.checked, false);
  assert.equal(inputs[2].props.checked, true);
  assert.equal(inputs[3].props.disabled, true);
  buttons[2].props.onClick();
  inputs[0].props.onChange({ target: { checked: false } });
  assert.deepEqual(details, [3]);
  assert.deepEqual(choices, [[1, false]]);
});

test("KOT sync keeps generated reward rows for settlement", () => {
  const { usePosOrderStore } = load("../../store/posOrderStore.ts");
  usePosOrderStore.setState({ cart: [{ line_key: "paid", product_id: 1, product_name: "Laptop", qty: 1,
    rate: 22000, discount_pct: 0, tax_pct: 10, unit: "Nos", sentToKot: false }] });
  usePosOrderStore.getState().markCartSentToKot(10, "KOT-10", [
    { id: 100, product_id: 1, product_name: "Laptop", qty: 1, rate: 22000, discount_pct: 2000/22000*100, tax_pct: 10 },
    { id: 101, product_id: 2, product_name: "Charger", qty: 1, rate: 2100, discount_pct: 100, tax_pct: 10 },
  ]);
  const cart = usePosOrderStore.getState().cart;
  assert.equal(cart.length, 2);
  assert.equal(cart[1].kot_item_id, 101);
  assert.equal(cart[1].rate, 2100);
  assert.equal(cart[1].discount_pct, 100);
  assert.equal(cart[1].tax_pct, 10);
  assert.equal(cart[1].sentToKot, true);
});
test("a Packet line and a Box line of one product are previewed separately", () => {
  const rows = promotionRequestLines([{ product_id: 1, qty: 1, sales_unit_id: 21 }, { product_id: 1, qty: 2, sales_unit_id: 21 },
    { product_id: 1, qty: 1, sales_unit_id: 19 }]);
  assert.equal(rows.map((row) => [row.preview_key, row.sales_unit_id, row.qty]).join(" "), "1@19,19,1 1@21,21,3");
  assert.equal(offerPreviewKey(1, undefined, undefined, 19), "1@19");
  assert.equal(offerPreviewKey(1), "1");
});
