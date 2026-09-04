// Regression coverage for the Fix 2 bug: markCartSentToKot() (posOrderStore.ts)
// used to flip sentToKot without ever syncing `rate` from the server-
// authoritative createKot() response, so the Cafe/KOT cart kept showing
// whatever rate the client submitted (e.g. normal rate) even when the
// backend actually resolved and billed a different (Offer) rate -- or
// silently dropped one half of a backend-side offer-cap split entirely,
// since the old code mapped product_id -> a single kot_item_id.
//
// This imports the REAL src/store/posOrderStore.ts module (via Node's
// --experimental-strip-types, no build step, no test framework installed
// in this repo) and drives its actual zustand store -- not a
// reimplementation of the reducer logic.
//
// Run (from paynttax-F/):
//   node --experimental-strip-types scripts/__regression__/test_markCartSentToKot.mjs

import assert from "node:assert/strict";
import { usePosOrderStore } from "../../src/store/posOrderStore.ts";

let passed = 0;
function check(name, fn) {
  try {
    fn();
    passed++;
    console.log(`PASS ${name}`);
  } catch (err) {
    console.error(`FAIL ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

function resetStore() {
  usePosOrderStore.setState({
    cart: [],
    orderMeta: {
      tableId: null, tableName: null, tokenNumber: "", waiterId: null, waiterName: null,
      customerId: null, customerName: null, orderType: null, activeKotIds: [], activeKotNos: [],
      discountAmount: 0,
    },
  });
}

// ── Scenario A: normal KOT item, no offer -- rate must stay in sync ────────
check("normal item: rate synced from server response (no-op when unchanged)", () => {
  resetStore();
  usePosOrderStore.setState({
    cart: [{
      line_key: "1::",
      product_id: 1, product_name: "Tea", qty: 2, unit: "Nos", rate: 20,
      tax_pct: 0, discount_pct: 0, sentToKot: false,
    }],
  });
  usePosOrderStore.getState().markCartSentToKot(100, "KOT-100", [
    { id: 9001, product_id: 1, rate: 20, qty: 2, discount_pct: 0 },
  ]);
  const line = usePosOrderStore.getState().cart[0];
  assert.equal(line.sentToKot, true);
  assert.equal(line.kot_item_id, 9001);
  assert.equal(line.rate, 20);
});

// ── Scenario B: offer-priced KOT item -- client sent normal rate, server ───
//    resolved an offer rate. This is the actual bug: cart used to keep 10.
check("offer item: cart rate overwritten with server-authoritative offer rate", () => {
  resetStore();
  usePosOrderStore.setState({
    cart: [{
      line_key: "5::",
      product_id: 5, product_name: "Egg", qty: 4, unit: "Nos", rate: 10, // client-submitted, normal rate
      tax_pct: 0, discount_pct: 0, sentToKot: false,
    }],
  });
  usePosOrderStore.getState().markCartSentToKot(101, "KOT-101", [
    { id: 9002, product_id: 5, rate: 5, qty: 4, discount_pct: 0 }, // server resolved offer rate 5
  ]);
  const line = usePosOrderStore.getState().cart[0];
  assert.equal(line.sentToKot, true);
  assert.equal(line.kot_item_id, 9002);
  assert.equal(line.rate, 5, "cart must reflect server-authoritative offer rate, not the client-submitted normal rate");
});

// ── Scenario C: partially capped offer -- backend split one requested line ─
//    into an offer-rate KOT item + a normal-rate KOT item. Old code silently
//    dropped one of the two kot_item_ids (last write wins on the id map) and
//    never represented the split qty/rate at all.
check("partially capped offer: split into two cart lines, one per real KOT item", () => {
  resetStore();
  usePosOrderStore.setState({
    cart: [{
      line_key: "5::",
      product_id: 5, product_name: "Egg", qty: 20, unit: "Nos", rate: 10,
      tax_pct: 0, discount_pct: 0, sentToKot: false,
    }],
  });
  usePosOrderStore.getState().markCartSentToKot(102, "KOT-102", [
    { id: 9003, product_id: 5, rate: 5, qty: 12, discount_pct: 0 },  // eligible offer portion
    { id: 9004, product_id: 5, rate: 10, qty: 8, discount_pct: 0 }, // remaining normal portion
  ]);
  const lines = usePosOrderStore.getState().cart.filter((l) => l.product_id === 5);
  assert.equal(lines.length, 2, "one requested line must become two real cart lines, not silently merged/dropped");
  assert.ok(lines.every((l) => l.sentToKot === true));

  const offerLine = lines.find((l) => l.kot_item_id === 9003);
  const normalLine = lines.find((l) => l.kot_item_id === 9004);
  assert.ok(offerLine, "offer-portion KOT item id must be preserved on its own cart line");
  assert.ok(normalLine, "normal-portion KOT item id must be preserved on its own cart line");
  assert.equal(offerLine.rate, 5);
  assert.equal(offerLine.qty, 12);
  assert.equal(normalLine.rate, 10);
  assert.equal(normalLine.qty, 8);

  // Total quantity must be conserved across the split.
  assert.equal(offerLine.qty + normalLine.qty, 20);
});

// ── Scenario D: already-sent lines from an earlier Send-to-KOT round must ──
//    never be touched by a later call's response (regression guard already
//    implicit in the original code -- kept explicit here).
check("already-sent line untouched by a later markCartSentToKot call", () => {
  resetStore();
  usePosOrderStore.setState({
    cart: [
      { line_key: "1::", product_id: 1, product_name: "Tea", qty: 1, unit: "Nos", rate: 20, tax_pct: 0, discount_pct: 0, sentToKot: true, kot_item_id: 500 },
      { line_key: "2::", product_id: 2, product_name: "Coffee", qty: 1, unit: "Nos", rate: 25, tax_pct: 0, discount_pct: 0, sentToKot: false },
    ],
  });
  usePosOrderStore.getState().markCartSentToKot(103, "KOT-103", [
    { id: 9005, product_id: 2, rate: 25, qty: 1, discount_pct: 0 },
  ]);
  const [teaLine, coffeeLine] = usePosOrderStore.getState().cart;
  assert.equal(teaLine.kot_item_id, 500, "earlier round's kot_item_id must not be overwritten");
  assert.equal(teaLine.rate, 20);
  assert.equal(coffeeLine.kot_item_id, 9005);
});

// ── Scenario E: Open Item (no product_id) -- no server offer eligibility, ──
//    must keep prior behavior untouched.
check("open item: no product_id, kot_item_id stays undefined, rate untouched", () => {
  resetStore();
  usePosOrderStore.setState({
    cart: [{
      line_key: "openitem::1",
      product_id: undefined, product_name: "Custom Dish", qty: 1, unit: "Nos", rate: 99,
      tax_pct: 0, discount_pct: 0, sentToKot: false,
    }],
  });
  usePosOrderStore.getState().markCartSentToKot(104, "KOT-104", [
    { id: 9006, product_id: 1, rate: 20, qty: 1, discount_pct: 0 }, // unrelated real product line in same KOT
  ]);
  const line = usePosOrderStore.getState().cart[0];
  assert.equal(line.sentToKot, true);
  assert.equal(line.kot_item_id, undefined);
  assert.equal(line.rate, 99);
});

console.log(`\n${passed} passed`);
if (process.exitCode) {
  console.error("SOME TESTS FAILED");
} else {
  console.log("ALL TESTS PASSED");
}
