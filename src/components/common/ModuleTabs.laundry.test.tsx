// LAUNDRY: the Creation / Accounting tab rows list only the laundry sidebar's own Creation / Accounting
// pages; page-specific tab sets (Laundry, Laundry Masters) and every other category are unchanged.
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import ModuleTabs from "./ModuleTabs";
import { useAuthStore } from "../../store/authStore";

afterEach(cleanup);

const as = (businessCategory: string) =>
  useAuthStore.setState({ role: "admin", permissions: ["ALL"], businessCategory } as never);

const draw = (type: "creation" | "accounting" | "laundry" | "laundryMasters") =>
  render(<MemoryRouter initialEntries={["/x"]}><ModuleTabs type={type} /></MemoryRouter>);

describe("ModuleTabs by business category", () => {
  it("LAUNDRY: Creation and Accounting rows show only the laundry pages", () => {
    as("LAUNDRY");
    draw("creation");
    for (const name of ["Customer", "Branch", "Users", "Employee", "Ledger", "Account Groups", "Bank", "Tax & Tax Models"]) {
      expect(screen.getByText(name)).toBeTruthy();
    }
    expect(screen.queryByText("Product")).toBeNull();
    expect(screen.queryByText("Warehouse")).toBeNull();
    cleanup();
    draw("accounting");
    for (const name of ["Payment", "Journal", "Contra", "Petty Cash", "Bank Reconciliation"]) expect(screen.getByText(name)).toBeTruthy();
    expect(screen.queryByText("Receipt")).toBeNull();
  });

  it("LAUNDRY staff: no Creation or Accounting row", () => {
    useAuthStore.setState({ role: "user", permissions: ["ALL"], businessCategory: "LAUNDRY" } as never);
    expect(draw("creation").container.innerHTML).toBe("");
    cleanup();
    expect(draw("accounting").container.innerHTML).toBe("");
  });

  it("LAUNDRY: Laundry and Laundry Masters tabs stay", () => {
    as("LAUNDRY");
    draw("laundry");
    expect(screen.getByText("New Order")).toBeTruthy();
    cleanup();
    draw("laundryMasters");
    for (const name of ["Garments", "Services", "Price List", "Add-ons"]) expect(screen.getByText(name)).toBeTruthy();
  });

  it.each(["SUPERMARKET", "HYPERMARKET", "RESTAURANT", "CAFE"])("%s keeps the Creation and Accounting rows", (category) => {
    as(category);
    draw("creation");
    expect(screen.getByText("Customer")).toBeTruthy();
    cleanup();
    draw("accounting");
    expect(screen.getByText("Receipt")).toBeTruthy();
  });
});
