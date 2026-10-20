import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import test from "node:test";
import ts from "typescript";

const require = createRequire(import.meta.url);
const source = readFileSync(new URL("./customerService.ts", import.meta.url), "utf8");

test("concurrent customer reads share one request, but completed balances are refreshed", async () => {
  let calls = 0;
  const resolveRequests = [];
  let authToken = "test-auth";
  const api = { get: () => {
    calls += 1;
    return new Promise((resolve) => { resolveRequests.push(resolve); });
  } };
  const module = { exports: {} };
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  vm.runInNewContext(code, {
    module, exports: module.exports,
    require: (name) => name === "../../api/api" ? api : require(name),
    localStorage: { getItem: () => authToken }, Map, Promise,
  });
  const { getCustomerById } = module.exports;
  const first = getCustomerById(7);
  const concurrent = getCustomerById(7);
  assert.equal(first, concurrent);
  assert.equal(calls, 1);
  authToken = "different-auth";
  const otherLogin = getCustomerById(7);
  assert.notEqual(otherLogin, first);
  assert.equal(calls, 2);
  authToken = "test-auth";
  resolveRequests[0]({ data: { current_ledger_balance: 25 } });
  resolveRequests[1]({ data: { current_ledger_balance: 25 } });
  assert.equal((await first).current_ledger_balance, 25);
  assert.equal((await otherLogin).current_ledger_balance, 25);
  await new Promise((resolve) => setImmediate(resolve));
  const later = getCustomerById(7);
  assert.notEqual(later, first);
  assert.equal(calls, 3);
  resolveRequests[2]({ data: { current_ledger_balance: -50 } });
  assert.equal((await later).current_ledger_balance, -50);
});
