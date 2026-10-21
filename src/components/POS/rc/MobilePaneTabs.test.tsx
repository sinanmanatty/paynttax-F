// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import MobilePaneTabs, { posPaneClass } from "./MobilePaneTabs";

afterEach(cleanup);

describe("posPaneClass", () => {
  it("below lg only the active pane shows", () => {
    expect(posPaneClass("menu", "menu")).not.toMatch(/(^| )hidden( |$)/);
    expect(posPaneClass("menu", "cart")).toMatch(/(^| )hidden( |$)/);
    expect(posPaneClass("cart", "cart")).not.toMatch(/(^| )hidden( |$)/);
    expect(posPaneClass("cart", "menu")).toMatch(/(^| )hidden( |$)/);
  });
  it("at lg both panes always render side by side (desktop unchanged)", () => {
    for (const view of ["menu", "cart"] as const) {
      expect(posPaneClass(view, "menu")).toContain("lg:contents");
      expect(posPaneClass(view, "cart")).toMatch(/lg:(flex|w-auto)/);
    }
    expect(posPaneClass("menu", "cart")).toContain("lg:flex");
  });
});

describe("MobilePaneTabs", () => {
  it("is hidden at lg and switches panes", () => {
    const onChange = vi.fn();
    render(<MobilePaneTabs view="menu" onChange={onChange} cartCount={2} pendingCount={1} />);
    expect(screen.getByRole("tablist").className).toContain("lg:hidden");
    fireEvent.click(screen.getByText("Order"));
    expect(onChange).toHaveBeenCalledWith("cart");
    expect(screen.getByTestId("mobile-pending").textContent).toBe("Pending 1");
  });
  it("no pending text at zero", () => {
    render(<MobilePaneTabs view="cart" onChange={() => {}} cartCount={0} pendingCount={0} />);
    expect(screen.queryByTestId("mobile-pending")).toBeNull();
  });
});
