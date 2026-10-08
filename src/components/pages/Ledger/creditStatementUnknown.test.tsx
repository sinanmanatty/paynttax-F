// @vitest-environment jsdom
// LF-01: the backend returns due/balance/creditNote = null (+ balanceIndeterminate)
// for an invoice whose settlement cannot be proven. The statement must show
// "Unknown", never a confirmed ₹0.00, and its footer total must say it is incomplete.
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, render, renderHook } from "@testing-library/react";
import NormalTable from "../../Billing/NormalTable";
import { useTableFilter } from "../../hooks/useTableFilter";
import { creditTransactionColumns, customerCreditTransactionColumns, type CreditStatementRow } from "./TransactionColumns";

afterEach(cleanup);

const COL = { due: 5, payments: 6, creditNote: 7, balance: 8 } as const;
const KEYS = ["due", "payments", "creditNote", "balance"];

const known = (id: number, due: number, extra: Record<string, unknown> = {}) => ({
  id, sl: id, date: "Sep 18, 2026", type: "Invoice", remark: "", details: `INV-${id}`,
  due, payments: 0, creditNote: 0, balance: due, user: "admin", ...extra,
});
const unknown = (id: number, extra: Record<string, unknown> = {}) => ({
  id, sl: id, date: "Sep 18, 2026", type: "Invoice", remark: "", details: `INV-${id}`,
  due: null, payments: 0, creditNote: null, balance: null, balanceIndeterminate: true, ...extra,
});

function show(rows: CreditStatementRow[], columns = customerCreditTransactionColumns(rows)) {
  const { container } = render(
    <NormalTable columns={columns} data={rows} showTotal totalKeys={KEYS} showActions={false} />,
  );
  const trs = Array.from(container.querySelectorAll("tbody tr"));
  const cells = (tr: Element) => Array.from(tr.querySelectorAll("td")).map((td) => td.textContent ?? "");
  const total = cells(container.querySelector("tr.bg-gray-300") as Element);
  const body = trs.filter((tr) => !tr.classList.contains("bg-gray-300")).map(cells).filter((c) => c.length > 5);
  return { body, total };
}

describe("credit statement: known amounts", () => {
  it("1. known outstanding 0 shows ₹ 0.00", () => {
    const { body } = show([known(1, 0)]);
    expect(body[0][COL.due]).toBe("₹ 0.00");
    expect(body[0][COL.balance]).toBe("₹ 0.00");
  });

  it("2. known outstanding 472 shows ₹ 472.00", () => {
    const { body } = show([known(1, 472)]);
    expect(body[0][COL.due]).toBe("₹ 472.00");
    expect(body[0][COL.balance]).toBe("₹ 472.00");
  });
});

describe("credit statement: unknown amounts", () => {
  it("3. indeterminate due = null shows Unknown", () => {
    const { body } = show([unknown(1)]);
    expect(body[0][COL.due]).toContain("Unknown");
    expect(body[0][COL.due]).not.toContain("0.00");
  });

  it("4. indeterminate balance = null shows Unknown", () => {
    const { body } = show([unknown(1)]);
    expect(body[0][COL.balance]).toContain("Unknown");
    expect(body[0][COL.creditNote]).toContain("Unknown");
  });

  it("5. null amount is Unknown even when the flag is missing or false", () => {
    for (const balanceIndeterminate of [undefined, false]) {
      const { body } = show([{ ...unknown(1), balanceIndeterminate }]);
      expect(body[0][COL.due]).toContain("Unknown");
      expect(body[0][COL.balance]).toContain("Unknown");
      cleanup();
    }
  });

  it("5c. indeterminate flag overrides inconsistent numeric due and balance", () => {
    const { body, total } = show([known(1, 472), unknown(2, { due: 99, balance: 99 })]);
    expect(body[1][COL.due]).toBe("Unknown");
    expect(body[1][COL.balance]).toBe("Unknown");
    expect(total[COL.due]).toContain("known subtotal ₹ 472.00");
    expect(total[COL.balance]).toContain("known subtotal ₹ 472.00");
  });

  it("5b. the known Receipt payments of an unknown row still show as a number", () => {
    const { body } = show([unknown(1, { payments: 25 })]);
    expect(body[0][COL.payments]).toBe("₹ 25.00");
  });
});

describe("credit statement: footer totals", () => {
  it("6. mixed known + unknown rows give an explicitly incomplete total", () => {
    const { total } = show([known(1, 472), unknown(2)]);
    expect(total[COL.due]).toContain("472.00");
    expect(total[COL.due]).toMatch(/Unknown|incomplete/i);
    expect(total[COL.due]).not.toBe("₹ 472.00");
    expect(total[COL.balance]).toMatch(/Unknown|incomplete/i);
    expect(total[COL.creditNote]).toContain("Unknown");
    expect(total[COL.payments]).toBe("₹ 0.00");
  });

  it("7. all-unknown rows never show a confirmed ₹ 0.00 total", () => {
    const { total } = show([unknown(1), unknown(2)]);
    expect(total[COL.due]).toContain("Unknown");
    expect(total[COL.due]).not.toContain("0.00");
    expect(total[COL.balance]).toContain("Unknown");
  });

  it("8. all-known rows keep exact totals", () => {
    const { total } = show([known(1, 472), known(2, 0), known(3, 100)]);
    expect(total[COL.due]).toBe("₹ 572.00");
    expect(total[COL.balance]).toBe("₹ 572.00");
    expect(total[COL.payments]).toBe("₹ 0.00");
  });

  it("8b. an all-zero known statement still totals a confirmed ₹ 0.00", () => {
    const { total } = show([known(1, 0), known(2, 0)]);
    expect(total[COL.due]).toBe("₹ 0.00");
  });
});

describe("customer / supplier compatibility", () => {
  it("9. supplier-style rows (no flag, numeric everywhere) render and total unchanged", () => {
    const rows = [
      { id: 1, sl: 1, date: "Sep 1, 2026", type: "Purchase", remark: "", details: "PINV-1",
        due: 900, payments: 100, creditNote: 0, balance: 900, user: "a" },
      { id: 2, sl: 2, date: "Sep 2, 2026", type: "Purchase", remark: "", details: "PINV-2",
        due: 0, payments: 0, creditNote: 0, balance: 0, user: "a" },
    ];
    const { body, total } = show(rows, creditTransactionColumns);
    expect(body[1][COL.due]).toBe("₹ 0.00");
    expect(total[COL.due]).toBe("₹ 900.00");
    expect(total[COL.payments]).toBe("₹ 100.00");
  });
});

describe("filtering", () => {
  it("10. filtering never turns an unknown (null) value into numeric zero", () => {
    const rows: CreditStatementRow[] = [known(1, 0), unknown(2), known(3, 472)];
    const { result } = renderHook(() => useTableFilter(rows));
    act(() => result.current.applyFilter({ type: "due", value: "0" }));
    const ids = result.current.filteredData.map((r) => r.id);
    expect(ids).toContain(1);
    expect(ids).not.toContain(2);                 // null is not "0"
    act(() => result.current.applyFilter());
    const kept = result.current.filteredData.find((r) => r.id === 2);
    expect(kept?.due).toBeNull();
    expect(kept?.balanceIndeterminate).toBe(true);
  });
});
