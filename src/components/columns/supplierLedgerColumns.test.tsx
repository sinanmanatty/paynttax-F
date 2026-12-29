// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import NormalTable from "../Billing/NormalTable";
import { supplierLedgerColumns } from "./supplierLedgerColumns";
import { formatBalance } from "../../utils/currency";

afterEach(cleanup);

function balanceCells(balances: number[]) {
  const rows = balances.map((balance, index) => ({
    id: index + 1,
    name: `Supplier ${index + 1}`,
    totalPurchase: 0,
    returns: 0,
    paid: 0,
    other: 0,
    balance,
  }));
  const { container } = render(
    <NormalTable
      columns={supplierLedgerColumns}
      data={rows}
      showTotal
      totalKeys={["totalPurchase", "returns", "paid", "other", "balance"]}
      showActions={false}
    />,
  );
  const desktopRows = Array.from(container.querySelector("table")!.querySelectorAll("tbody tr"));
  const at = supplierLedgerColumns.findIndex((column) => column.key === "balance");
  const values = desktopRows.map((row) => row.querySelectorAll("td")[at]?.textContent ?? "");
  const classes = desktopRows.map((row) => row.querySelectorAll("td")[at]?.querySelector("span")?.className ?? "");
  return {
    body: values.slice(1), total: values[0],
    bodyClasses: classes.slice(1), totalClass: classes[0],
  };
}

describe("supplier fund balance presentation", () => {
  it("shows positive payable as CR in row and footer", () => {
    const { body, total, bodyClasses, totalClass } = balanceCells([100, 25]);
    expect(body).toEqual(["₹ 100.00 CR", "₹ 25.00 CR"]);
    expect(total).toBe("₹ 125.00 CR");
    expect(bodyClasses).toEqual(["text-green-600", "text-green-600"]);
    expect(totalClass).toBe("text-green-600");
  });

  it("shows supplier advance as DR in row and footer", () => {
    const { body, total, bodyClasses, totalClass } = balanceCells([-50, -25]);
    expect(body).toEqual(["₹ 50.00 DR", "₹ 25.00 DR"]);
    expect(total).toBe("₹ 75.00 DR");
    expect(bodyClasses).toEqual(["text-orange-500", "text-orange-500"]);
    expect(totalClass).toBe("text-orange-500");
  });

  it("shows zero without a debit or credit side", () => {
    const { body, total, bodyClasses, totalClass } = balanceCells([0, 0]);
    expect(body).toEqual(["₹ 0.00", "₹ 0.00"]);
    expect(total).toBe("₹ 0.00");
    expect(bodyClasses).toEqual(["text-slate-600", "text-slate-600"]);
    expect(totalClass).toBe("text-slate-600");
  });

  it("leaves the shared customer formatter unchanged", () => {
    expect(formatBalance(100).text).toBe("100.00 DR");
    expect(formatBalance(-50).text).toBe("50.00 CR");
  });
});
