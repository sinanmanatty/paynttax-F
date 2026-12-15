import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

vi.mock("../../../components/POS/POSHeader", () => ({ default: () => <div data-testid="header" /> }));
vi.mock("../../../components/POS/ProductGrid", () => ({
  default: (p: any) => <div data-testid="grid" data-loading={String(!!p.loading)} />,
}));
vi.mock("../../../components/POS/POSSidebar", () => ({
  default: (p: any) => (
    <div data-testid="sidebar" data-variant={p.variant}>
      {p.onClose && <button onClick={p.onClose}>close-sheet</button>}
    </div>
  ),
}));
vi.mock("./POSActionRail", () => ({ default: () => <div data-testid="rail" /> }));
vi.mock("./CategoryPanels", () => ({
  CategorySection: () => <div data-testid="categories" />,
  CategoryChipsBar: () => <div data-testid="chips" />,
}));

import { POSStackedLayout, POSWideLayout } from "./POSLayouts";

afterEach(cleanup);

const header: any = { search: "", setSearch: vi.fn(), onScan: vi.fn(), scanInputRef: { current: null } };
const grid: any = { products: [], addToCart: vi.fn(), layout: "normal" };

describe("POSWideLayout", () => {
  const base: any = { header, grid, loading: true, actionRail: {}, categories: {}, sidebar: {} };

  it("desktop: scaled wrapper and full cart panel", () => {
    const { container } = render(<POSWideLayout scaled {...base} />);
    expect((container.firstChild as HTMLElement).style.transform).toBe("scale(0.8)");
    expect(screen.getByTestId("sidebar").dataset.variant).toBe("panel");
    expect(screen.getByTestId("rail")).toBeTruthy();
    expect(screen.getByTestId("categories")).toBeTruthy();
    expect(screen.getByTestId("grid").dataset.loading).toBe("true");
  });

  it("tablet landscape: real size and narrow cart panel", () => {
    const { container } = render(<POSWideLayout scaled={false} {...base} />);
    expect((container.firstChild as HTMLElement).style.transform).toBe("");
    expect(screen.getByTestId("sidebar").dataset.variant).toBe("panel-narrow");
  });
});

describe("POSStackedLayout", () => {
  const base: any = {
    header, grid, categories: {}, actionRail: {}, sidebar: {},
    menuOpen: false, setMenuOpen: vi.fn(), cartSheetOpen: false, setCartSheetOpen: vi.fn(),
    cartCount: 1, currency: "INR", totalLabel: "1,000.00",
  };

  it("shows the cart bar with count and total, no sheet or menu", () => {
    render(<POSStackedLayout {...base} />);
    expect(screen.getByText("1 item")).toBeTruthy();
    expect(screen.getByText("INR 1,000.00")).toBeTruthy();
    expect(screen.getByTestId("chips")).toBeTruthy();
    expect(screen.queryByTestId("sidebar")).toBeNull();
    expect(screen.queryByTestId("rail")).toBeNull();
  });

  it("pluralises the item count", () => {
    render(<POSStackedLayout {...base} cartCount={3} />);
    expect(screen.getByText("3 items")).toBeTruthy();
  });

  it("opens the cart sheet from the bar and the menu from the hamburger", () => {
    const setCartSheetOpen = vi.fn();
    const setMenuOpen = vi.fn();
    render(<POSStackedLayout {...base} setCartSheetOpen={setCartSheetOpen} setMenuOpen={setMenuOpen} />);
    fireEvent.click(screen.getByText("View Cart"));
    expect(setCartSheetOpen).toHaveBeenCalledWith(true);
    fireEvent.click(screen.getByLabelText("Menu"));
    expect(setMenuOpen).toHaveBeenCalledWith(true);
  });

  it("renders the sheet and closes it", () => {
    const setCartSheetOpen = vi.fn();
    render(<POSStackedLayout {...base} cartSheetOpen setCartSheetOpen={setCartSheetOpen} />);
    expect(screen.getByTestId("sidebar").dataset.variant).toBe("sheet");
    fireEvent.click(screen.getByText("close-sheet"));
    expect(setCartSheetOpen).toHaveBeenCalledWith(false);
  });

  it("renders the slide-in menu and closes it from the backdrop", () => {
    const setMenuOpen = vi.fn();
    const { container } = render(<POSStackedLayout {...base} menuOpen setMenuOpen={setMenuOpen} />);
    expect(screen.getByTestId("rail")).toBeTruthy();
    fireEvent.click(container.querySelector(".bg-black\\/40") as HTMLElement);
    expect(setMenuOpen).toHaveBeenCalledWith(false);
  });

  it("draws the grid without a loading flag", () => {
    render(<POSStackedLayout {...base} />);
    expect(screen.getByTestId("grid").dataset.loading).toBe("false");
  });
});
