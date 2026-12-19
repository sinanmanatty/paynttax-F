import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import test from "node:test";
import ts from "typescript";

const require = createRequire(import.meta.url);
const module = { exports: {} };
vm.runInNewContext(ts.transpileModule(readFileSync(new URL("./paymentAmountDefaults.ts", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText, { module, exports: module.exports, require });
const { remainingPaymentAmount, defaultPaymentAmount } = module.exports;

function modalHarness(initialPayments = [], billingPaymentUi = true, partyLabel = "customer") {
  const state = [];
  let cursor = 0;
  let submitted;
  const modalModule = { exports: {} };
  const imports = {
    react: {
      useEffect() {},
      useState(initial) {
        const index = cursor++;
        if (!(index in state)) state[index] = initial;
        return [state[index], (value) => { state[index] = value; }];
      },
    },
    "../POS/CommonModal": { __esModule: true, default: "section" },
    "../common/Select": { __esModule: true, default: "select" },
    "lucide-react": { Trash2: "svg" },
    "../../services/billing/paymentModes": {
      activePaymentModes: (modes) => modes, isRetiredPaymentMode: () => false,
    },
    "../Billing/useCustomers": {
      customerLedgerBalanceTone: () => "text-red-600",
      formatCustomerLedgerBalance: () => "CLOSING BALANCE: USD 300.00 Cr",
    },
    "./paymentAmountDefaults": module.exports,
    "../../utils/currency": { currencyCode: () => "INR", formatMoney: (v) => Number(v || 0).toFixed(2) },
  };
  vm.runInNewContext(ts.transpileModule(readFileSync(new URL("./MultiplePaymentModal.tsx", import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText, { module: modalModule, exports: modalModule.exports, require: (name) => imports[name] || require(name) });
  return {
    render() {
      cursor = 0;
      const tree = modalModule.exports.PaymentModeModal({
        open: true, onClose() {}, onDone: (payments) => { submitted = payments; },
        saleTotal: 500, initialPayments, billingPaymentUi, currency: "USD",
        paymentModes: ["CASH", "CREDIT", "BANK"], defaultBankId: 9,
        customerBalance: { customerId: 1, status: "ready", amount: -300 },
        partyLabel,
      });
      const nodes = [];
      function visit(node) {
        if (Array.isArray(node)) return node.forEach(visit);
        if (!node || typeof node !== "object") return;
        nodes.push(node);
        visit(node.props?.children);
      }
      visit(tree);
      return nodes;
    },
    submitted: () => submitted,
  };
}

test("modal removes ledger-credit checkbox but retains closing balance", () => {
  for (const billingUi of [true, false]) {
    const modal = modalHarness([], billingUi);
    modal.render().find((node) => node.type === "select").props.onChange({ target: { value: "CREDIT" } });
    const nodes = modal.render();
    assert.ok(nodes.some((node) => node.props.children === "CLOSING BALANCE: USD 300.00 Cr"));
    assert.ok(!nodes.some((node) => node.props.type === "checkbox"));
  }
  const source = readFileSync(new URL("./MultiplePaymentModal.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(source, /Apply existing ledger Cr|Unchecked CREDIT/);
});

test("Purchase CREDIT uses supplier balance without customer payment labels", () => {
  const modal = modalHarness([], false, "supplier");
  modal.render().find((node) => node.type === "select").props.onChange({ target: { value: "CREDIT" } });
  const nodes = modal.render();
  assert.ok(nodes.some((node) => node.props.children === "CLOSING BALANCE: USD 300.00 Cr"));
  assert.ok(!nodes.some((node) => node.props.children === "Select customer" || node.props.children === "New unpaid CREDIT"));
  const purchase = readFileSync(new URL("../Billing/PaymentSection.tsx", import.meta.url), "utf8");
  assert.match(purchase, /type === "purchase"[\s\S]*?formatCustomerLedgerBalance\(supplierBalance, currency\)/);
  assert.match(purchase, /!billingPaymentUi && type !== "purchase" && <span[^>]*>New unpaid CREDIT/);
});

test("new CREDIT remains ordinary credit; CASH and BANK splits retain their amounts", () => {
  const modal = modalHarness();
  for (const [mode, amount] of [["CREDIT", "300"], ["CASH", "100"], ["BANK", "100"]]) {
    modal.render().find((node) => node.type === "select").props.onChange({ target: { value: mode } });
    modal.render().find((node) => node.props.placeholder === "Amount").props.onChange({ target: { value: amount } });
    modal.render().find((node) => node.props.children === "Add").props.onClick();
  }
  modal.render().find((node) => node.props.children === "Done").props.onClick();
  assert.equal(modal.submitted().length, 3);
  assert.equal(modal.submitted().reduce((sum, row) => sum + row.amount, 0), 500);
  assert.ok(modal.submitted().every((row) => row.uses_existing_ledger_credit === false));
  assert.equal(modal.submitted()[2].bank_id, 9);
});

test("editing an existing classified split preserves its settlement classification", () => {
  const modal = modalHarness([
    { id: 1, mode: "CREDIT", amount: 300, uses_existing_ledger_credit: true },
    { id: 2, mode: "CASH", amount: 200 },
  ]);
  modal.render().find((node) => node.props["aria-label"] === "Edit payment").props.onClick();
  modal.render().find((node) => node.props.children === "Add").props.onClick();
  modal.render().find((node) => node.props.children === "Done").props.onClick();
  assert.equal(modal.submitted().find((row) => row.mode === "CREDIT").uses_existing_ledger_credit, true);
});

test("next CASH, CREDIT, or BANK split defaults to remaining amount", () => {
  const allocated = [{ amount: 200 }];
  for (const mode of ["CASH", "CREDIT", "BANK"]) {
    assert.equal(defaultPaymentAmount(remainingPaymentAmount(500, allocated)), "300.00", mode);
  }
  assert.deepEqual(allocated, [{ amount: 200 }]);
  assert.equal(defaultPaymentAmount(remainingPaymentAmount(500, [{ amount: 500 }])), "");
  assert.equal(defaultPaymentAmount(remainingPaymentAmount(500, [{ amount: 200.01 }])), "299.99");
});

test("Billing modal prefill respects manual edits and requires Add", () => {
  const source = readFileSync(new URL("./MultiplePaymentModal.tsx", import.meta.url), "utf8");
  const select = source.indexOf("activePaymentModes(paymentModes).map");
  const remaining = source.indexOf("Remaining:", select);
  const creditBalance = source.indexOf('mode.trim().toUpperCase() === "CREDIT"', select);
  assert.ok(select < creditBalance && creditBalance < remaining && remaining < source.indexOf("Sale Total:", remaining));
  assert.match(source, /setAmount\(payments.length > 0 \? defaultPaymentAmount\(balance\) : ""\)/);
  assert.match(source, /billingPaymentUi && !amountManuallyEdited/);
  assert.match(source, /useState\(""\)/);
  assert.match(source, /fallbackAmount = !billingPaymentUi && balance > 0 \? balance : 0/);
  assert.match(source, /setAmountManuallyEdited\(true\)/);
  assert.match(source, /onClick=\{handleAdd\}/);
  assert.match(source, /onPaymentsPreview\?\.\(nextPayments\)/);
  assert.match(source, /onPaymentsPreview\?\.\(remainingPayments\)/);
  assert.match(source, /const handleEdit = \(payment: PaymentEntry\) =>/);
  assert.match(source, /setAmount\(payment\.amount\.toFixed\(2\)\)/);
  assert.match(source, /aria-label="Edit payment"/);
  assert.match(source, /paymentAmount > balance \+ 0\.01/);
  assert.match(source, /uses_existing_ledger_credit: mode\.trim\(\)\.toUpperCase\(\) === "CREDIT" && applyExistingCredit/);
});

test("Billing split summary shows modes and amounts without settlement labels", () => {
  const source = readFileSync(new URL("../Billing/PaymentSection.tsx", import.meta.url), "utf8");
  assert.match(source, /billingPaymentUi \? undefined : "rounded-md bg-white px-2 py-1 shadow-sm"/);
  assert.match(source, /billingPaymentUi\s+\? payment.mode.toUpperCase\(\)/);
  assert.doesNotMatch(source, /CREDIT \(ledger Cr\)|CREDIT \(unpaid\)/);
  assert.match(source, /!billingPaymentUi && type !== "purchase" && <span[^>]*>New unpaid CREDIT/);
  assert.match(source, /displayedPayments = billingPaymentUi && paymentModeOpen && previewPayments !== null/);
  assert.match(source, /onPaymentsPreview=\{billingPaymentUi \? setPreviewPayments : undefined\}/);
  assert.match(source, /currency \? `\$\{currency\} `/);
  assert.ok(source.indexOf('aria-label="Payment breakdown"') < source.indexOf("Attach File(s) to Invoice"));
});
