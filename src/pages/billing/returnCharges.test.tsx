// @vitest-environment jsdom
import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import ReturnChargesPanel from "./ReturnChargesPanel";
import { addComponents, chargeFromSource, chargeProblem, chargesOfReturn, chargesPaidBack, followGoods, sharedRate, type ReturnCharge } from "./returnCharges";

afterEach(cleanup);
const line = (id: number, product_name: string, charge: Record<string, unknown>, more = {}) =>
  chargeFromSource({ source_invoice_item_id: id, product_name, remaining_qty: 1, tax_pct: 0, components: [], charge, ...more });
// A bill of an exclusive-tax restaurant: 10.00 service + 5% VAT, and a fee of 7.00 outside VAT, half of it paid back before.
const service = line(1, "Service Charge", { accounting_treatment: "income", total: 10.5, tax: 0.5, remaining_total: 10.5, remaining_tax: 0.5 },
  { tax_pct: 5, components: [{ component_name: "CGST", component_amount: 0.25 }, { component_name: "SGST", component_amount: 0.25 }] });
const fee = line(2, "Municipality Fee", { accounting_treatment: "liability", total: 7, tax: 0, remaining_total: 3.5, remaining_tax: 0 }, { remaining_qty: 0.5 });
const pick = (charge: ReturnCharge, amount: string) => ({ ...charge, picked: true, amount });

describe("charges paid back", () => {
  it("nothing goes back until it is ticked", () => {
    expect(chargesPaidBack([service, fee], "exclusive")).toMatchObject({ net: 0, tax: 0, total: 0, lines: [] });
  });

  it("the whole rest is sent as the share that is left, a part as its share of the billed charge", () => {
    const back = chargesPaidBack([pick(service, "5.25"), pick(fee, "3.5")], "exclusive");
    expect(back).toMatchObject({ net: 8.5, tax: 0.25, total: 8.75, rates: [5] });
    expect(back.lines).toMatchObject([
      { source_invoice_item_id: 1, product_id: null, product_name: "Service Charge", qty: 0.5 },
      { source_invoice_item_id: 2, product_id: null, product_name: "Municipality Fee", qty: 0.5 }]);
    expect(back.components).toEqual([{ component_name: "CGST", amount: 0.125 }, { component_name: "SGST", amount: 0.125 }]);
  });

  it.each([["exclusive", "3.33"], ["inclusive", "3.33"], ["exclusive", "0.01"], ["exclusive", "10.49"]])(
    "a part comes to the amount typed (%s, %s)", (mode, amount) => {
      const back = chargesPaidBack([pick(service, amount)], mode);
      expect(back.total.toFixed(2)).toBe(Number(amount).toFixed(2));
      expect(back.net + back.tax).toBeCloseTo(back.total, 6);
    });

  it("asks for an amount, and never pays back more than is left", () => {
    expect(chargeProblem([service, fee])).toBe("");
    expect(chargeProblem([pick(service, "")])).toMatch(/how much of Service Charge/);
    expect(chargeProblem([pick(service, "10.5"), pick(fee, "3.51")])).toBe("Only 3.50 of Municipality Fee is left to pay back");
    expect(chargeProblem([pick(fee, "3.50")])).toBe("");
  });

  it("opens a draft with what is still left on the bill, and a posted return as it was", () => {
    const saved = [{ source_invoice_item_id: 9, product_name: "Biryani", total: 100, charge_treatment: null },
      { source_invoice_item_id: 2, product_name: "Municipality Fee", total: 7, tax_amt: 0, qty: "1", charge_treatment: "liability" }];
    expect(chargesOfReturn(saved, [service, fee]).map((c) => [c.name, c.picked, c.amount])).toEqual([["Service Charge", false, ""], ["Municipality Fee", true, "3.5"]]);
    const posted = chargesOfReturn(saved, null);
    expect(posted).toMatchObject([{ name: "Municipality Fee", liability: true, picked: true, amount: "7" }]);
    expect(chargesPaidBack(posted, "exclusive").total).toBe(7);
  });

  it("adds the tax of the charges to the tax rows of the goods", () => {
    expect(addComponents([{ component_name: "CGST", amount: 1 }], [{ component_name: "CGST", amount: 0.5 }, { component_name: "Cess", amount: 0.1 }]))
      .toEqual([{ component_name: "CGST", amount: 1.5 }, { component_name: "Cess", amount: 0.1 }]);
    expect([sharedRate(5, [5]), sharedRate(5, [18]), sharedRate(null, [5]), sharedRate(null, []), sharedRate("multiple", [5])]).toEqual([5, "multiple", 5, null, "multiple"]);
  });
});

describe("a percentage paid back", () => {
  // 10% service charge and 5% VAT on 180 of goods.
  const rate = line(3, "Service Charge 10%", { accounting_treatment: "income", percent: 10, goods: 180, total: 18.9, tax: 0.9, remaining_total: 18.9, remaining_tax: 0.9 }, { tax_pct: 5 });
  const back = (charge: ReturnCharge, goods: number) => followGoods([charge], goods)[0].amount;

  it("follows the goods that come back until an amount is typed", () => {
    const ticked = pick(rate, "18.9");
    expect([90, 60, 180, 200].map((goods) => back(ticked, goods))).toEqual(["9.45", "6.3", "18.9", "18.9"]);
    expect(back(ticked, 0)).toBe("18.9");                                                // the food was fine, only the charge goes back
    expect(back({ ...ticked, amount: "5", typed: true }, 90)).toBe("5");
    expect(back(rate, 90)).toBe("");
  });

  it("never offers more than is left, and leaves a fixed charge alone", () => {
    expect(back(pick({ ...rate, remaining_total: 4 }, "4"), 90)).toBe("4");
    expect(back(pick(service, "10.5"), 90)).toBe("10.5");
  });

  it("keeps the amount of a saved draft", () => {
    const [saved] = chargesOfReturn([{ source_invoice_item_id: 3, total: 2, charge_treatment: "income" }], [rate]);
    expect(back(saved, 90)).toBe("2");
  });

  it("on screen the amount moves with the items, and stays once typed", () => {
    const Host = ({ goods }: { goods: number }) => {
      const [charges, setCharges] = useState([rate]);
      return <ReturnChargesPanel charges={followGoods(charges, goods)} onChange={setCharges} />;
    };
    const { rerender } = render(<Host goods={180} />);
    const amount = () => (screen.getByLabelText(/^Amount of Service Charge/) as HTMLInputElement).value;
    fireEvent.click(screen.getByRole("checkbox"));
    expect(amount()).toBe("18.9");
    rerender(<Host goods={90} />);
    expect(amount()).toBe("9.45");
    fireEvent.change(screen.getByLabelText(/^Amount of Service Charge/), { target: { value: "7" } });
    rerender(<Host goods={60} />);
    expect(amount()).toBe("7");
  });
});

describe("Charges on this bill", () => {
  const Host = ({ start, readOnly = false }: { start: ReturnCharge[]; readOnly?: boolean }) => {
    const [charges, setCharges] = useState(start);
    return <><ReturnChargesPanel charges={charges} onChange={setCharges} readOnly={readOnly} /><output>{chargesPaidBack(charges, "exclusive").total}</output></>;
  };
  const amount = (name: string) => screen.getByLabelText(`Amount of ${name} to pay back`) as HTMLInputElement;

  it("ticking a charge gives back all that is left, and the amount can be lowered", () => {
    render(<Host start={[service, fee]} />);
    expect(amount("Municipality Fee").disabled).toBe(true);
    expect(screen.getByText(/of 3.50, 3.50 already paid back/)).toBeTruthy();
    fireEvent.click(screen.getByLabelText(/^Municipality Fee/));
    expect(screen.getByRole("status").textContent).toBe("3.5");
    fireEvent.change(amount("Municipality Fee"), { target: { value: "1" } });
    expect(screen.getByRole("status").textContent).toBe("1");
    fireEvent.click(screen.getByLabelText(/^Municipality Fee/));
    expect(screen.getByRole("status").textContent).toBe("0");
  });

  it("offers nothing on a charge that was fully paid back, and is not there without charges", () => {
    render(<Host start={[{ ...fee, remaining_total: 0, remaining_qty: 0 }]} />);
    expect(screen.getByText(/Nothing left, 7.00 already paid back/)).toBeTruthy();
    expect((screen.getByRole("checkbox") as HTMLInputElement).disabled).toBe(true);
    cleanup();
    render(<Host start={[]} />);
    expect(screen.queryByText("Charges on this bill")).toBeNull();
  });
});
