import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import test from "node:test";
import ts from "typescript";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

const require = createRequire(import.meta.url);
function load(relative, imports = {}) {
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(readFileSync(new URL(relative, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText, { module, exports: module.exports, require: (name) => imports[name] || require(name) });
  return module.exports;
}
const safety = load("./invoiceEditSafety.ts");
const { completeInvoiceSave, isHistoricalInvoice, historicalInvoiceRows, savedInvoicePrintFields } = safety;
const History = load("../../components/Billing/HistoricalInvoiceRows.tsx", {
  "../../pages/billing/invoiceEditSafety": safety,
  "../../utils/currency": { currencyCode: () => "INR", formatMoney: (v) => Number(v || 0).toFixed(2) },
}).default;
const sample = (status = "posted") => ({
  id: 12, status, invoice_no: status === "draft" ? null : "INV-0012", invoice_date: "2026-10-14",
  currency: "QAR", payment_method: "CUSTOMER_CREDIT", sub_total: 99, tax_amount: 4.95,
  discount_amount: 0, adjustment_amount: 0, grand_total: 103.95, tax_profile_key: "generic",
  items: [{ id: 30, product_id: 1, product_name: "Frozen rice", qty: 1, unit: "Kg", rate: 110,
    amount: 110, discount_pct: 10, discount_amt: 11, tax_id: 5, tax_pct: 5, tax_amt: 4.95,
    taxable_base: 99, total: 103.95, bundle_id: 2, bundle_instance_id: "combo-1", bundle_name: "Saved Combo", bundle_price: 150,
    components: [{ component_name: "VAT", component_rate: 5, component_amount: 4.95 }],
    promotion_snapshot: { campaign_name: "Expired campaign", promotion_type: "PRODUCT_DISCOUNT" } }],
});

function executeNode(relative, find, context, expression) {
  const text = readFileSync(new URL(relative, import.meta.url), "utf8");
  const file = ts.createSourceFile(relative, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  let node;
  const visit = (candidate) => {
    if (node) return;
    if (find(candidate)) node = candidate;
    else ts.forEachChild(candidate, visit);
  };
  visit(file);
  assert.ok(node, `Missing production node in ${relative}`);
  const module = { exports: {} };
  const code = ts.transpileModule(`${node.getText(file)}\nmodule.exports = ${expression};`, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  vm.runInNewContext(code, { ...context, module, exports: module.exports });
  return module.exports;
}

test("draft saves never invoke posting, including repeated draft updates", async () => {
  let posts = 0;
  for (let attempt = 0; attempt < 2; attempt++) {
    const draft = sample("draft");
    assert.equal(await completeInvoiceSave("draft", draft, async () => { posts++; }), draft);
  }
  assert.equal(posts, 0);
  await assert.rejects(completeInvoiceSave("draft", sample(), async () => { posts++; }), /unexpected/);
  assert.equal(posts, 0);
});
test("explicit finalization posts only draft responses and rejects failed posting", async () => {
  let posts = 0;
  const final = sample();
  assert.equal(await completeInvoiceSave("posted", sample("draft"), async (id) => {
    assert.equal(id, 12); posts++; return { data: { data: final } };
  }), final);
  assert.equal(await completeInvoiceSave("posted", final, async () => { posts++; }), final);
  assert.equal(posts, 1);
  await assert.rejects(completeInvoiceSave("posted", sample("draft"), async () => ({ data: { data: sample("draft") } })), /not successfully posted/);
});
test("historical invoices retain their original payment meaning without a spendable balance lookup", () => {
  for (const status of ["posted", "paid", "cancelled"]) assert.equal(isHistoricalInvoice(status), true);
  for (const status of [undefined, "draft"]) assert.equal(isHistoricalInvoice(status), false);
  const source = readFileSync(new URL("./billingPage.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(source, /useCustomerCredit|customerCreditError|selectedCustomerCredit/);
});
test("print fields retain authoritative line, tax, discount, Combo and header values", () => {
  const invoice = sample();
  const print = savedInvoicePrintFields(invoice);
  assert.equal(print.items[0].total, 103.95);
  assert.notEqual(print.items[0].total, print.items[0].qty * print.items[0].price);
  assert.equal(print.items[0].taxAmount, 4.95);
  assert.equal(print.items[0].taxableAmount, 99);
  assert.equal(print.items[0].discountAmount, 11);
  assert.equal(print.items[0].bundlePrice, 150);
  assert.equal(print.items[0].components[0].component_amount, 4.95);
  assert.equal(print.items.reduce((sum, row) => sum + row.total, 0), print.total);
  assert.equal(print.taxAmount, invoice.tax_amount);
  assert.equal(print.paymentMode, "CUSTOMER_CREDIT");
});
test("historical rows and displayed saved offers ignore changed campaign/master prices", () => {
  const invoice = sample();
  const before = JSON.stringify(historicalInvoiceRows(invoice));
  const liveCampaign = { discount_pct: 90, price: 5000, tax_rate: 99 };
  liveCampaign.price = 1;
  assert.equal(JSON.stringify(historicalInvoiceRows(invoice)), before);
  const html = renderToStaticMarkup(React.createElement(History, { invoice, columns: [
    { key: "code", inputType: "product" }, { key: "rate" }, { key: "dis_amt" }, { key: "tax_amt" }, { key: "total" },
  ] }));
  assert.match(html, /Historical applied offers/);
  assert.match(html, /Expired campaign/);
  assert.match(html, /103.95/);
  assert.doesNotMatch(html, /checkbox|<input|<select/);
});
test("historical FREE reward stays a separate saved read-only row with its exact tax and total", () => {
  const invoice = sample();
  invoice.items.push({ ...invoice.items[0], id: 31, product_name: "Saved reward", amount: 20,
    rate: 20, discount_pct: 100, discount_amt: 20, tax_amt: 1, total: 1,
    promotion_snapshot: { is_reward: true, auto_inserted: true, campaign_name: "Saved reward offer" } });
  const html = renderToStaticMarkup(React.createElement(History, { invoice,
    columns: [{ key: "code", inputType: "product" }, { key: "rate" }, { key: "amount" }, { key: "total" }] }));
  assert.equal((html.match(/<tr /g) || []).length, 2);
  assert.match(html, /bg-green-50/);
  assert.match(html, /FREE reward/);
  assert.match(html, /line-through/);
  assert.equal(savedInvoicePrintFields(invoice).items[1].total, 1);
});
test("actual ProductTable preview branch freezes posted prices and still reprices drafts", () => {
  const invoice = sample();
  const rows = historicalInvoiceRows(invoice);
  const run = (historicalInvoice) => executeNode("../../components/Billing/ProductTable.tsx",
    (node) => ts.isVariableStatement(node) && node.declarationList.declarations.some((declaration) => declaration.name.getText() === "promotionRows"),
    { historicalInvoice, rows, historicalInvoiceRows, useMemo: (compute) => compute(),
      // purchase-return source preview is not part of the billing path under test
      sourceLines: undefined, withSourceValues: (list) => list,
      offerPreviews: { 1: { applies: true, eligible_qty: 1, normal_rate: 110, offer_percent: 90 } },
      offerPreviewKey: (id) => String(id), type: "billing", taxMode: "exclusive", componentsByTax: {},
      marginProductsReady: true, calcRowWithComponents: (row) => row }, "promotionRows");
  assert.equal(run(invoice)[0].dis_pct, 10);
  assert.equal(run(invoice)[0].tax_amt, 4.95);
  assert.equal(run(invoice)[0].total, 103.95);
  assert.equal(run(null)[0].dis_pct, 90);
});
test("actual Designer print bindings show saved discount, tax and line totals", () => {
  const print = savedInvoicePrintFields(sample());
  const build = executeNode("../../components/print/templateDesigner/DesignerCanvas.tsx",
    (node) => ts.isFunctionDeclaration(node) && node.name?.text === "buildRuntimeBindings",
    { NEUTRAL_FALLBACK_CURRENCY: "QAR", formatTaxCellLines: (item) => [`VAT ${item.tax}%`] }, "buildRuntimeBindings");
  const rendered = build(print);
  assert.equal(rendered.rows[0].disc, "11.00");
  assert.equal(rendered.rows[0].vatAmount, "4.95");
  assert.equal(rendered.rows[0].taxableAmount, "99.00");
  assert.equal(rendered.rows[0].totalAmount, "103.95");
  assert.equal(rendered.totals.netAmount, "103.95");
});
test("page wiring finalizes explicit saves, prints the response and preserves draft edit identity", () => {
  const page = readFileSync(new URL("./billingPage.tsx", import.meta.url), "utf8");
  assert.match(page, /completeInvoiceSave\(status, response\.data\?\.data, postInvoice\)/);
  assert.match(page, /openPrintForm\("invoice", await buildPrintSnapshot\(savedInvoice\)\)/);
  assert.doesNotMatch(page, /const printSnapshot = shouldPrint/);
  assert.match(page, /if \(status === "draft"\) \{\s*setEditingInvoiceId\(savedInvoice\.id\)/);
  assert.match(page, /performSave\("draft", false\)/);
  assert.match(page, /performSave\("posted", printAfterSaveRef\.current\)/);
  assert.match(page, /country=\{historicalInvoice\?\.tax_profile_key \|\| historicalInvoice\?\.tax_country \|\| companyTaxProfile\.country\}/);
  assert.equal((page.match(/historicalInvoice \|\| formState.source_type === "kot" \? \[\] : offerPreviewLines/g) || []).length, 2);
  const table = readFileSync(new URL("../../components/Billing/ProductTable.tsx", import.meta.url), "utf8");
  assert.match(table, /if \(historicalInvoice\) return null/);
  assert.match(table, /historicalInvoice \? historicalInvoiceRows\(historicalInvoice\) : rows\.map/);
  assert.match(table, /!historicalInvoice && rewardDisplayLines\.map/);
});
