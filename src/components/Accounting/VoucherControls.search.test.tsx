import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LedgerSelect } from "./VoucherControls";

const ledgers = [
  { id: 1, ledger_name: "Test Supermarket Bank", ledger_code: "BANK-3" },
  { id: 2, ledger_name: "Traveling Expense", ledger_code: "EXP-1" },
];

afterEach(cleanup);

const type = (text: string) => {
  render(<LedgerSelect value="" ledgers={ledgers} currency="INR" onChange={vi.fn()} />);
  const box = screen.getByRole("textbox");
  fireEvent.focus(box);
  fireEvent.change(box, { target: { value: text } });
};

describe("LedgerSelect search", () => {
  it.each(["Test Supermarket", "test sup bank", "bank-3", "super"])("finds a ledger typed as %s", (text) => {
    type(text);
    expect(screen.getByText("Test Supermarket Bank")).toBeTruthy();
    expect(screen.queryByText("Traveling Expense")).toBeNull();
  });

  it("finds nothing for words no ledger has", () => {
    type("test cash");
    expect(screen.queryByText("Test Supermarket Bank")).toBeNull();
  });
});
