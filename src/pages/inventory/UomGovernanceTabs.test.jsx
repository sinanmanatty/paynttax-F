// @vitest-environment jsdom
// A tab of Units, Pricing & Returns is offered only to someone who can use it.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { useAuthStore } from "../../store/authStore";

vi.mock("../../components/layout/Layout", () => ({ default: ({ children }) => children }));
vi.mock("../../components/common/Breadcrumb", () => ({ default: () => null }));
vi.mock("../../components/common/ModuleTabs", () => ({ default: () => null }));
vi.mock("../../components/inventory/ItemPricesTab", () => ({ default: () => null }));
vi.mock("../../api/api", () => {
  const get = () => Promise.resolve({ data: { success: true, data: ["PRICE_LISTS", "RETURN_RECEIPTS",
    "MIN_PRICE_ENFORCEMENT", "LANDED_COST"].map((feature) => ({ feature, released: true, enabled: true, effective: true })) } });
  return { default: { get, post: get, put: get, patch: get, delete: get } };
});

import UomGovernancePage from "./UomGovernancePage";

afterEach(cleanup);

const tabsFor = async (role, permissions, props = {}) => {
  useAuthStore.setState({ role, permissions });
  render(<MemoryRouter><UomGovernancePage {...props} /></MemoryRouter>);
  return (await screen.findAllByRole("tab")).map((tab) => tab.textContent).filter((name) =>
    ["Item prices", "Price lists", "Price approvals", "Returned goods", "Settings"].includes(name));
};

describe("Units, Pricing & Returns tabs", () => {
  it("gives a cashier who handles returns only the returned goods", async () => {
    expect(await tabsFor("user", ["SALES_RETURN", "POS"])).toEqual(["Returned goods"]);
  });

  it("gives a price manager the lists and approvals, without the company settings", async () => {
    expect(await tabsFor("user", ["PRICE_LIST", "PRICE_OVERRIDE_APPROVE"])).toEqual(["Price lists", "Price approvals"]);
  });

  it("opens Sales > Returned Goods on the returned goods alone, even for the admin", async () => {
    expect(await tabsFor("admin", [], { returnsOnly: true })).toEqual(["Returned goods"]);
    cleanup();
    expect(await tabsFor("user", ["SALES_RETURN"], { returnsOnly: true })).toEqual(["Returned goods"]);
  });

  it("gives the company admin every tab", async () => {
    expect(await tabsFor("admin", [])).toEqual(
      ["Item prices", "Price lists", "Price approvals", "Returned goods", "Settings"]);
  });
});
