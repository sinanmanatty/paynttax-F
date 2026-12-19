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
const balance = load("./useCustomers.ts", {
  "../../services/creations/customerService": {},
  "../../utils/currency": { currencyCode: () => "INR", formatMoney: (v) => Number(v || 0).toFixed(2) },
});

test("one current ledger balance uses Dr/Cr, never an invented zero", () => {
  const base = { customerId: 1 };
  assert.equal(balance.formatCustomerLedgerBalance({ ...base, status: "ready", amount: -300 }, "QR"), "CLOSING BALANCE: QR 300.00 Cr");
  assert.equal(balance.formatCustomerLedgerBalance({ ...base, status: "ready", amount: 211.25 }, "USD"), "CLOSING BALANCE: USD 211.25 Dr");
  assert.equal(balance.formatCustomerLedgerBalance({ ...base, status: "ready", amount: 0 }, "QR"), "CLOSING BALANCE: QR 0.00");
  assert.equal(balance.customerLedgerBalanceTone({ ...base, status: "ready", amount: 211.25 }), "text-green-600");
  assert.equal(balance.customerLedgerBalanceTone({ ...base, status: "ready", amount: -300 }), "text-red-600");
  assert.equal(balance.customerLedgerBalanceTone({ ...base, status: "ready", amount: 0 }), "text-slate-600");
  assert.equal(balance.formatCustomerLedgerBalance({ ...base, status: "loading" }, "QR"), "Loading balance…");
  assert.equal(balance.formatCustomerLedgerBalance({ ...base, status: "error" }, "QR"), "Balance unavailable");
  assert.equal(balance.formatCustomerLedgerBalance({ ...base, status: "ready", amount: 211.25 }), "Loading currency…");
});

test("customer dropdown renders no opening-balance fallback", () => {
  const source = readFileSync(new URL("./useCustomers.ts", import.meta.url), "utf8");
  assert.doesNotMatch(source, /c\.opening_balance|c\.opening_type/);
  assert.match(source, /current_ledger_balance/);
  assert.match(source, /currentRequest !== requestId\.current/);
  const Select = load("./CustomerSelect.tsx", {
    "./useCustomers": balance,
    "lucide-react": { X: () => React.createElement("span") },
  }).default;
  const html = renderToStaticMarkup(React.createElement(Select, {
    customers: [{ id: 1, name: "QA Customer - 001", opening_balance: 0 }],
    value: "1", displayValue: "QA Customer - 001", onChange() {}, onClear() {},
    selectedBalance: { customerId: 1, status: "loading" }, currency: "QR",
  }));
  assert.match(html, /Loading balance…/);
  assert.doesNotMatch(html, /Debit Balance|Credit Balance|Net Balance|QR 0\.00/);
  const selected = renderToStaticMarkup(React.createElement(Select, {
    customers: [{ id: 1, name: "QA Customer - 001", code: "C001" }],
    value: "1", displayValue: "QA Customer - 001", onChange() {}, onClear() {},
    selectedBalance: { customerId: 1, status: "ready", amount: -300 }, currency: "QR",
  }));
  assert.match(selected, /CLOSING BALANCE: QR 300\.00 Cr/);
  assert.match(selected, /text-red-600/);
  const switched = renderToStaticMarkup(React.createElement(Select, {
    customers: [{ id: 2, name: "Second Customer" }],
    value: "2", displayValue: "Second Customer", onChange() {}, onClear() {},
    selectedBalance: { customerId: 1, status: "ready", amount: -300 }, currency: "QR",
  }));
  assert.doesNotMatch(switched, /CLOSING BALANCE/);
  assert.doesNotMatch(readFileSync(new URL("./CustomerSelect.tsx", import.meta.url), "utf8"),
    /onMouseEnter|showSelectedBalance|hoveredBalance/);
});

test("visible autocomplete results show their own ledger balance below the code", () => {
  for (const [status, amount, expected, tone] of [
    ["ready", 211.25, "CLOSING BALANCE: QAR 211.25 Dr", "text-green-600"],
    ["ready", -300, "CLOSING BALANCE: QAR 300.00 Cr", "text-red-600"],
    ["ready", 0, "CLOSING BALANCE: QAR 0.00", "text-slate-600"],
    ["loading", undefined, "Loading balance…", "text-slate-600"],
    ["error", undefined, "Balance unavailable", "text-slate-600"],
  ]) {
    const requestedIds = [];
    const Select = load("./CustomerSelect.tsx", {
      react: { ...React, useState: (initial) => React.useState(initial === false ? true : initial) },
      "./useCustomers": { ...balance, useCustomerLedgerBalance: (customerId) => {
        requestedIds.push(customerId);
        return { balance: { customerId, status, amount } };
      } },
      "lucide-react": { X: () => React.createElement("span") },
    }).default;
    const html = renderToStaticMarkup(React.createElement(Select, {
      customers: [{ id: 7, name: "Customer Seven", code: "C007" }],
      value: "", displayValue: "Customer", currency: "QAR", onChange() {}, onClear() {},
    }));
    assert.deepEqual(requestedIds, [7]);
    assert.ok(html.includes(expected));
    assert.ok(html.includes(tone));
    assert.ok(html.indexOf("C007") < html.indexOf(expected));
    if (status !== "ready") assert.doesNotMatch(html, /0\.00/);
  }
});

test("selected dropdown row reuses the already loaded selected balance", () => {
  const requestedIds = [];
  const Select = load("./CustomerSelect.tsx", {
    react: { ...React, useState: (initial) => React.useState(initial === false ? true : initial) },
    "./useCustomers": { ...balance, useCustomerLedgerBalance: (id) => {
      requestedIds.push(id);
      return { balance: { customerId: id, status: "loading" } };
    } },
    "lucide-react": { X: () => React.createElement("span") },
  }).default;
  const html = renderToStaticMarkup(React.createElement(Select, {
    customers: [{ id: 7, name: "Customer Seven", code: "C007" }],
    value: "7", displayValue: "Customer Seven", currency: "QAR",
    selectedBalance: { customerId: 7, status: "ready", amount: -30 },
    onChange() {}, onClear() {},
  }));
  assert.deepEqual(requestedIds, []);
  assert.match(html, /CLOSING BALANCE: QAR 30\.00 Cr/);
});

test("Purchase supplier selection uses posted balance, currency, and safe loading states", () => {
  const SupplierSelect = load("../common/SupplierSearchInput.tsx", {
    "../Billing/useCustomers": balance,
    "../../services/creations/supplierService": {},
    "../../components/common/RightDrawer": { __esModule: true, default: () => null },
    "../../components/creation/CustomerForm": { __esModule: true, default: () => null },
    "lucide-react": { Plus: () => null, X: () => null },
  }).default;
  for (const [status, amount, expected, tone] of [
    ["ready", -300, "CLOSING BALANCE: QAR 300.00 Cr", "text-red-600"],
    ["ready", 211.25, "CLOSING BALANCE: QAR 211.25 Dr", "text-green-600"],
    ["ready", 0, "CLOSING BALANCE: QAR 0.00", "text-slate-600"],
    ["loading", undefined, "Loading balance…", "text-slate-600"],
    ["error", undefined, "Balance unavailable", "text-slate-600"],
  ]) {
    const html = renderToStaticMarkup(React.createElement(SupplierSelect, {
      value: 7, label: "Supplier Seven", onChange() {},
      balance: { customerId: 7, status, amount }, currency: "QAR",
    }));
    assert.match(html, /Supplier Name/);
    assert.ok(html.includes(expected));
    assert.ok(html.includes(tone));
    if (status !== "ready") assert.doesNotMatch(html, /QAR 0\.00/);
  }
  const source = readFileSync(new URL("../common/SupplierSearchInput.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(source, /s\.opening_balance|CLOSING BALANCE: INR/);
  assert.match(readFileSync(new URL("../common/useSupplierLedgerBalance.ts", import.meta.url), "utf8"),
    /current_ledger_balance/);
});
