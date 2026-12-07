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
const payment = load("./paymentModes.ts");

test("current tenders exclude retired mode, including split payments", () => {
  const choices = ["CASH", "BANK", "CREDIT", "MULTIPLE", "CARD", "CUSTOMER_CREDIT", " customer_credit "];
  assert.deepEqual(Array.from(payment.activePaymentModes(choices)), ["CASH", "BANK", "CREDIT", "MULTIPLE", "CARD"]);
  for (const mode of ["CREDIT", "CASH", "BANK"]) assert.equal(payment.hasRetiredPayment(mode, []), false);
  assert.equal(payment.hasRetiredPayment("MULTIPLE", [{ mode: "CASH" }, { mode: "CREDIT" }]), false);
  assert.equal(payment.hasRetiredPayment(" customer_credit ", []), true);
  assert.equal(payment.hasRetiredPayment("MULTIPLE", [{ mode: "BANK" }, { mode: "customer_credit" }]), true);

  const Split = load("../../components/payment/MultiplePaymentModal.tsx", {
    "../../services/billing/paymentModes": payment,
    "../Billing/useCustomers": {
      formatCustomerLedgerBalance: () => "Balance unavailable",
      customerLedgerBalanceTone: () => "text-slate-600",
    },
    "../../utils/currency": { currencyCode: () => "INR", formatMoney: (v) => Number(v || 0).toFixed(2) },
    "./paymentAmountDefaults": load("../../components/payment/paymentAmountDefaults.ts"),
    "lucide-react": { Trash2: () => React.createElement("span") },
    "../POS/CommonModal": { __esModule: true, default: ({ children }) => React.createElement("div", null, children) },
    "../common/Select": { __esModule: true, default: ({ children, ...props }) => React.createElement("select", props, children) },
  }).PaymentModeModal;
  const html = renderToStaticMarkup(React.createElement(Split, {
    open: true, onClose() {}, onDone() {}, saleTotal: 100,
    paymentModes: ["CASH", "BANK", "CREDIT", "CUSTOMER_CREDIT"],
  }));
  assert.match(html, /value="CASH"/);
  assert.match(html, /value="BANK"/);
  assert.match(html, /value="CREDIT"/);
  assert.doesNotMatch(html, /value="CUSTOMER_CREDIT"/);
});

test("historical tender stays readable but cannot become a new payment choice", () => {
  const Controls = load("../../components/Accounting/VoucherControls.tsx", {
    "../../services/billing/paymentModes": payment,
    "../../utils/backdropDismiss": {},
    "../../utils/currency": { currencyCode: () => "INR", formatMoney: (v) => Number(v || 0).toFixed(2) },
    react: { ...React, useState: () => [true, () => {}] },
  });
  const html = renderToStaticMarkup(React.createElement(Controls.PaymentModeSelect, {
    value: "CUSTOMER_CREDIT", modes: ["CASH", "CREDIT", "CUSTOMER_CREDIT"], onChange() {},
  }));
  assert.equal((html.match(/Historical Customer Credit/g) || []).length, 1);
  assert.match(html, /CASH/);
  assert.match(html, /CREDIT/);
});

test("returns retain no-refund posting while balance panels stay removed", () => {
  const returnPage = readFileSync(new URL("../../pages/billing/salesReturnPage.tsx", import.meta.url), "utf8");
  const billingPage = readFileSync(new URL("../../pages/billing/billingPage.tsx", import.meta.url), "utf8");
  const ledgerPage = readFileSync(new URL("../../pages/reports/LedgerReportPage.tsx", import.meta.url), "utf8");
  const section = readFileSync(new URL("../../components/Billing/PaymentSection.tsx", import.meta.url), "utf8");
  assert.match(returnPage, /refund_method: historicalReturn\.current \? formState\.refund_method : "CREDIT_NOTE"/);
  assert.doesNotMatch(returnPage + billingPage + ledgerPage, /Available Customer Credit|Debit Balance.*Credit Balance.*Net Balance/s);
  assert.doesNotMatch(section, /Return settlement:|Return value credits|Historical settlement:/);
  const modal = readFileSync(new URL("../../components/Billing/NoBillReturnModal.tsx", import.meta.url), "utf8");
  assert.match(modal, /refundMethod = "CREDIT_NOTE"/);
});
