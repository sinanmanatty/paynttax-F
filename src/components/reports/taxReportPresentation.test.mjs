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
  const fileRequire = createRequire(fileURLToPath(url));
  const require = (name) => {
    if (!name.startsWith(".")) return fileRequire(name);
    const extension = existsSync(fileURLToPath(new URL(`${name}.ts`, url))) ? ".ts" : ".tsx";
    return load(`${name}${extension}`, url);
  };
  vm.runInNewContext(code, { module, exports: module.exports, require });
  return module.exports;
}
const { historicalTaxRateDisplay, salesTaxReconciliation } = load("./taxReportPresentation.ts");
const { default: Summary } = load("./TaxReconciliationSummary.tsx");
const { outputTaxReportColumns } = load("../columns/taxReportColumns.ts");
const rows = [
  { docType: "Sale", taxableAmount: 1529, outputTax: 76.45 },
  { docType: "Sale Return", taxableAmount: 709.5, outputTax: -35.48 },
  { docType: "Purchase", taxableAmount: 10000, inputTax: 500 },
];

test("sales reconciliation deducts returns while preserving gross rows", () => {
  const original = JSON.stringify(rows);
  assert.equal(JSON.stringify(salesTaxReconciliation(rows)), JSON.stringify({
    grossSalesTaxable: 1529, salesReturnTaxable: 709.5, netTaxable: 819.5,
    outputTaxOnSales: 76.45, taxReversedOnReturns: 35.48, netOutputTax: 40.97,
  }));
  assert.equal(JSON.stringify(rows), original);
  assert.equal(salesTaxReconciliation(rows.slice(1, 2)).netOutputTax, -35.48);
  assert.equal(salesTaxReconciliation([]).netTaxable, 0);
});

test("compact summary shows only net taxable sales and net output tax, per country wording", () => {
  const render = (country) => renderToStaticMarkup(React.createElement(Summary, { rows, country }));
  const india = render("India");
  assert.ok(india.includes("Net Taxable Sales") && india.includes("Net Output GST"));
  assert.ok(india.includes("819.50") && india.includes("40.97"));
  assert.ok(render("United Arab Emirates").includes("Net Output VAT"));
  assert.ok(render("Canada").includes("Net Output Tax"));
  for (const gone of ["Gross Sales Taxable Amount", "Sales Return Taxable Amount", "Output Tax on Sales",
    "Tax Reversed on Sales Returns", "Net Taxable Amount"]) assert.ok(!india.includes(gone));
});

test("returns are deducted whichever sign the payload carries; purchases are ignored", () => {
  const signedBothWays = [
    { docType: "Sale", taxableAmount: 1000, outputTax: 100 },
    { docType: "Sale Return", taxableAmount: -200, outputTax: 20 },          // positive tax / negative taxable
    { docType: "Sale Return", taxableAmount: 300, taxAmount: 30 },           // flat taxAmount only
    { docType: "Purchase", taxableAmount: 9999, inputTax: 999 },
  ];
  const t = salesTaxReconciliation(signedBothWays);
  assert.equal(t.netTaxable, 500);
  assert.equal(t.netOutputTax, 50);
  const html = renderToStaticMarkup(React.createElement(Summary, { rows: signedBothWays, country: "India" }));
  assert.ok(html.includes("500.00") && html.includes("50.00"));
});

test("stored 5 percent survives rounded amounts and mixed rates remain explicit", () => {
  const row = { docType: "Sale Return", taxableAmount: 49.5, taxAmount: 2.48,
    taxPercent: 5, taxRates: [5], taxRateDisplay: "5%" };
  assert.equal(historicalTaxRateDisplay(row), "5%");
  assert.equal(historicalTaxRateDisplay({ ...row, taxRateDisplay: undefined, taxRates: [5, 18], taxPercent: null }), "Mixed: 5%, 18%");
  assert.equal(historicalTaxRateDisplay({ docType: "Sale", taxPercent: null }), "Not recorded");
  const column = outputTaxReportColumns.find((column) => column.key === "taxRateDisplay");
  assert.equal(column.render(row), "5%");
  assert.equal(column.key, "taxRateDisplay"); // export and print use the stored text field
});
