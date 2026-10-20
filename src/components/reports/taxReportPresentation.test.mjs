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

test("six gross/return/net reconciliation labels render with historical totals", () => {
  const html = renderToStaticMarkup(React.createElement(Summary, { rows }));
  for (const label of ["Gross Sales Taxable Amount", "Sales Return Taxable Amount", "Net Taxable Amount",
    "Output Tax on Sales", "Tax Reversed on Sales Returns", "Net Output Tax"]) assert.ok(html.includes(label));
  assert.ok(html.includes("40.97"));
  assert.ok(html.includes("819.50"));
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
