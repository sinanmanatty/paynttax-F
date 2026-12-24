// @vitest-environment jsdom
import { describe, expect, it, beforeEach, afterEach, vi } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import DashboardShortcutsPage from "./DashboardShortcutsPage";
import { useAuthStore } from "../../store/authStore";
import { getDefaultShortcuts, getShortcutsStorageKey } from "../../services/dashboardShortcutsService";

beforeEach(() => {
  localStorage.clear();
  window.matchMedia = vi.fn().mockImplementation((query) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("default shortcuts", () => {
  const titles = (category: string) => getDefaultShortcuts(category).map((s) => s.title);
  it("a restaurant starts with the kitchen and waiter screens, a shop never sees them", () => {
    expect(titles("RESTAURANT")).toEqual(expect.arrayContaining(["POS", "Kitchen Display", "Waiter Screen"]));
    for (const shop of ["RETAIL", "SUPERMARKET", ""]) {
      expect(titles(shop)).toContain("POS");
      expect(titles(shop)).not.toContain("Kitchen Display");
      expect(titles(shop)).not.toContain("Waiter Screen");
    }
  });
});

describe("Dashboard Shortcuts Configuration (Settings → Dashboard Shortcuts)", () => {
  beforeEach(() => {
    localStorage.setItem(
      "user",
      JSON.stringify({ id: 10, admin_id: 42, username: "staff1" }),
    );

    useAuthStore.setState({
      role: "user",
      userId: 10,
      permissions: ["ALL"],
      businessCategory: "RETAIL",
    } as any);
  });

  it("computes storage key scoped per tenant, role, and userId", () => {
    const key = getShortcutsStorageKey("user", 10, 42);
    expect(key).toBe("paynttax_dashboard_shortcuts_42_user_10");

    // Falls back to getTenantId() from localStorage "user" when tenantId not explicitly passed
    const autoKey = getShortcutsStorageKey("user", 10);
    expect(autoKey).toBe("paynttax_dashboard_shortcuts_42_user_10");
  });

  it("renders active shortcuts list and available pages catalog", () => {
    render(
      <MemoryRouter initialEntries={["/settings/dashboard-shortcuts"]}>
        <DashboardShortcutsPage />
      </MemoryRouter>,
    );

    expect(
      screen.getByText("Dashboard Shortcuts Configuration"),
    ).toBeDefined();
    expect(
      screen.getByText(/Active Dashboard Shortcuts/i),
    ).toBeDefined();
    expect(
      screen.getByText(/Available Application Pages/i),
    ).toBeDefined();

    // Default shortcuts should be visible in active list
    expect(screen.getAllByText("Purchase").length).toBeGreaterThan(0);
    expect(screen.getAllByText("POS").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Sales").length).toBeGreaterThan(0);
  });

  it("searches available pages by name or module", () => {
    render(
      <MemoryRouter initialEntries={["/settings/dashboard-shortcuts"]}>
        <DashboardShortcutsPage />
      </MemoryRouter>,
    );

    const searchInput = screen.getByPlaceholderText(
      /Search pages by name, module, or description/i,
    );
    fireEvent.change(searchInput, { target: { value: "Barcode" } });

    expect(screen.getByText("Barcode Series")).toBeDefined();
  });

  it("adds a page to shortcuts and prevents duplicates", () => {
    render(
      <MemoryRouter initialEntries={["/settings/dashboard-shortcuts"]}>
        <DashboardShortcutsPage />
      </MemoryRouter>,
    );

    // Search for a page not in default list, e.g., 'Bank Master'
    const searchInput = screen.getByPlaceholderText(
      /Search pages by name, module, or description/i,
    );
    fireEvent.change(searchInput, { target: { value: "Bank Master" } });

    const addButtons = screen.getAllByRole("button", { name: /^Add$/i });
    expect(addButtons.length).toBeGreaterThan(0);
    fireEvent.click(addButtons[0]);

    // Now Bank Master should show 'Added' in catalog
    expect(screen.getByText("Added")).toBeDefined();
  });

  it("removes a shortcut when trash button is clicked", () => {
    render(
      <MemoryRouter initialEntries={["/settings/dashboard-shortcuts"]}>
        <DashboardShortcutsPage />
      </MemoryRouter>,
    );

    const removeBtn = screen.getByRole("button", { name: "Remove Users" });
    fireEvent.click(removeBtn);

    // Active count decreases
    expect(screen.getByText("Active Dashboard Shortcuts (5)")).toBeDefined();
  });

  it("saves layout to tenant-scoped localStorage and restores defaults", () => {
    render(
      <MemoryRouter initialEntries={["/settings/dashboard-shortcuts"]}>
        <DashboardShortcutsPage />
      </MemoryRouter>,
    );

    const saveBtn = screen.getByRole("button", { name: /Save Layout/i });
    fireEvent.click(saveBtn);

    expect(
      screen.getByText(/Shortcuts layout saved successfully/i),
    ).toBeDefined();

    const storedKey = "paynttax_dashboard_shortcuts_42_user_10";
    const raw = localStorage.getItem(storedKey);
    expect(raw).not.toBeNull();

    // Test restore defaults
    const restoreBtn = screen.getByRole("button", { name: /Restore Defaults/i });
    fireEvent.click(restoreBtn);

    const afterReset = localStorage.getItem(storedKey);
    // After reset, custom entry is removed
    expect(afterReset).toBeNull();
  });

  it("filters out pages the user lacks permission to access", () => {
    // Restrict permissions to only BILLING
    useAuthStore.setState({
      role: "user",
      userId: 10,
      permissions: ["BILLING"],
    } as any);

    render(
      <MemoryRouter initialEntries={["/settings/dashboard-shortcuts"]}>
        <DashboardShortcutsPage />
      </MemoryRouter>,
    );

    // Inventory masters like Customer Master should not be in the available list
    const searchInput = screen.getByPlaceholderText(
      /Search pages by name, module, or description/i,
    );
    fireEvent.change(searchInput, { target: { value: "Customer Master" } });

    expect(screen.queryByText("Customer Master")).toBeNull();
  });
});

describe("Dashboard Shortcuts for laundry shops", () => {
  beforeEach(() => {
    localStorage.setItem("user", JSON.stringify({ id: 1, admin_id: 42, username: "owner" }));
    useAuthStore.setState({
      role: "admin",
      userId: 1,
      permissions: ["ALL"],
      businessCategory: "LAUNDRY",
    } as Partial<ReturnType<typeof useAuthStore.getState>>);
  });

  const renderPage = () =>
    render(
      <MemoryRouter initialEntries={["/settings/dashboard-shortcuts"]}>
        <DashboardShortcutsPage />
      </MemoryRouter>,
    );

  it("starts with laundry shortcuts instead of POS / Purchase / Sales", () => {
    renderPage();
    expect(screen.getByText("Active Dashboard Shortcuts (6)")).toBeDefined();
    expect(screen.getAllByText("Laundry Orders").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Pending Payments").length).toBeGreaterThan(0);
    expect(screen.queryByText("POS")).toBeNull();
    expect(screen.queryByText("Purchase Return")).toBeNull();
    expect(screen.queryByText("Sales Return")).toBeNull();
  });

  it("offers only laundry-sidebar pages in the catalog", () => {
    renderPage();
    const search = screen.getByPlaceholderText(/Search pages by name, module, or description/i);
    fireEvent.change(search, { target: { value: "New Order" } });
    expect(screen.getAllByText("New Order").length).toBeGreaterThan(0);
    fireEvent.change(search, { target: { value: "Barcode" } });
    expect(screen.queryByText("Barcode Series")).toBeNull();
    fireEvent.change(search, { target: { value: "Stock" } });
    expect(screen.queryByText("Stock Management")).toBeNull();
    expect(screen.getByRole("button", { name: "Laundry" })).toBeDefined();
    expect(screen.queryByRole("button", { name: "Purchase" })).toBeNull();
    expect(screen.queryByRole("button", { name: "KOT" })).toBeNull();
  });

  it("drops saved non-laundry shortcuts and falls back to laundry defaults", () => {
    localStorage.setItem(
      "paynttax_dashboard_shortcuts_42_admin_1",
      JSON.stringify([{ id: "pos" }, { id: "purchase" }]),
    );
    renderPage();
    expect(screen.getByText("Active Dashboard Shortcuts (6)")).toBeDefined();
    expect(screen.queryByText("POS")).toBeNull();
  });

  it("keeps a list the laundry shop saved itself", () => {
    localStorage.setItem(
      "paynttax_dashboard_shortcuts_42_admin_1",
      JSON.stringify([{ id: "receipt" }, { id: "laundry-orders" }]),
    );
    renderPage();
    expect(screen.getByText("Active Dashboard Shortcuts (2)")).toBeDefined();
  });
});
