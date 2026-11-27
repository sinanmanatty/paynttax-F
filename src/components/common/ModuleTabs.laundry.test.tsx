// The module-wide Creation / Accounting quick-switch rows are hidden for LAUNDRY only; page-specific
// tab sets (Laundry, Laundry Masters) and every other category are unchanged.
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
  it("LAUNDRY: no Creation or Accounting row", () => {
    as("LAUNDRY");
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
