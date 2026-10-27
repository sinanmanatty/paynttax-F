// @vitest-environment jsdom
import { describe, expect, it, beforeEach, afterEach, vi } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { sidebarConfig } from "../config/sidebar";
import { useAuthStore } from "../store/authStore";
import Sidebar from "../components/layout/Sidebar";
import ModuleTabs from "../components/common/ModuleTabs";
import DashboardLayout from "../components/Dashboard/DashboardLayout";
import { dashboardConfig } from "../config/dashboardConfig";

beforeEach(() => {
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
});

vi.mock("../services/adminService", () => ({
  getAllAdmins: vi.fn().mockResolvedValue({ data: [] }),
}));

vi.mock("../services/dashboardService", () => ({
  getUserDashboard: vi.fn().mockResolvedValue({
    data: {
      data: {
        kpis: {
          mySales: 1000,
          myBillCount: 5,
          openInvoiceCount: 1,
          pendingAmount: 200,
          collectedToday: 800,
          customerCount: 4,
          quotationCount: 2,
          salesOrderCount: 1,
          salesReturnCount: 0,
        },
        periodSummary: {
          monthSales: 15000,
          topCustomer: { name: "ACME Corp", billCount: 3, amount: 5000 },
        },
        invoiceStatus: { draft: 0, posted: 5, paidToday: 4, open: 1 },
        cashFlow: { cash: 500, bank: 300, upiCard: 200, receipts: 1000 },
      },
    },
  }),
  getAdminDashboard: vi.fn().mockResolvedValue({
    data: {
      data: {
        kpis: {
          todaySales: 5000,
          todayPurchase: 3000,
          grossProfit: 2000,
          cashInHand: 1500,
        },
        cashFlow: { cash: 1500, bank: 2000, upiCard: 1500, receipts: 4000 },
        recentTransactions: [],
      },
    },
  }),
}));

describe("PAYNTTAX Frontend Navigation Redesign", () => {
  beforeEach(() => {
    useAuthStore.setState({
      role: "admin",
      permissions: ["ALL"],
      businessCategory: "RETAIL",
    } as any);
  });

  describe("TASK 1 — Sidebar Config Restructuring", () => {
    it("has Sales top-level item with path /billing and all Billing children", () => {
      const adminItems = sidebarConfig["admin"];
      const salesItem = adminItems.find((i) => i.name === "Sales");
      expect(salesItem).toBeDefined();
      expect(salesItem?.path).toBe("/billing");
      expect(salesItem?.permission).toBe("BILLING");

      const childNames = salesItem?.children?.map((c) => c.name);
      expect(childNames).toContain("POS");
      expect(childNames).toContain("Sales");
      expect(childNames).toContain("Quotation");
      expect(childNames).toContain("Sales Order");
      expect(childNames).toContain("Delivery Note");
      expect(childNames).toContain("Proforma Invoice");
      expect(childNames).toContain("Service Invoice");
      expect(childNames).toContain("Sales Return");
      expect(childNames).toContain("Transaction Report");
      expect(childNames).toContain("Ledger Fund");
    });

    it("has Purchase top-level item with path /inventory/purchase and all children in exact order", () => {
      const adminItems = sidebarConfig["admin"];
      const purchaseItem = adminItems.find((i) => i.name === "Purchase");
      expect(purchaseItem).toBeDefined();
      expect(purchaseItem?.path).toBe("/inventory/purchase");
      expect(purchaseItem?.permission).toBe("INVENTORY");

      const childNames = purchaseItem?.children?.map((c) => c.name);
      const coreChildNames = childNames?.filter((name) =>
        [
          "Purchase",
          "Purchase Return",
          "Purchase Order",
          "Purchase Report",
          "Item",
          "Stock",
          "Stock Adjustment",
        ].includes(name),
      );
      expect(coreChildNames).toEqual([
        "Purchase",
        "Purchase Return",
        "Purchase Order",
        "Purchase Report",
        "Item",
        "Stock",
        "Stock Adjustment",
      ]);
    });

    it("has Inventory top-level item moved from Creation pointing to /creation/customer", () => {
      const adminItems = sidebarConfig["admin"];
      const inventoryItem = adminItems.find((i) => i.name === "Inventory");
      expect(inventoryItem).toBeDefined();
      expect(inventoryItem?.path).toBe("/creation/customer");
      expect(inventoryItem?.permission).toBe("CREATION");

      const childNames = inventoryItem?.children?.map((c) => c.name);
      expect(childNames).toContain("Customer");
      expect(childNames).toContain("Supplier");
      expect(childNames).toContain("Units & Categories");
      expect(childNames).toContain("Barcode Series");
      expect(childNames).toContain("Offers & Combos");
      expect(childNames).toContain("Ledger");
      expect(childNames).toContain("Tax & Tax Models");
      expect(childNames).toContain("Branch");
      expect(childNames).toContain("Users");
    });

    it("preserves Accounting, Report, and Settings unchanged", () => {
      const adminItems = sidebarConfig["admin"];
      expect(adminItems.find((i) => i.name === "Accounting")).toBeDefined();
      expect(adminItems.find((i) => i.name === "Report")).toBeDefined();
      expect(adminItems.find((i) => i.name === "Settings")).toBeDefined();
    });

    it("renders direct clickable Links for Sales, Purchase, and Inventory in compact sidebar", () => {
      render(
        <MemoryRouter initialEntries={["/dashboard"]}>
          <Sidebar />
        </MemoryRouter>,
      );

      // Check Sales link
      const salesLink = screen.getByRole("link", { name: /Sales/i });
      expect(salesLink.getAttribute("href")).toBe("/billing");

      // Check Purchase link
      const purchaseLink = screen.getByRole("link", { name: /Purchase/i });
      expect(purchaseLink.getAttribute("href")).toBe("/inventory/purchase");

      // Check Inventory link
      const inventoryLink = screen.getByRole("link", { name: /Inventory/i });
      expect(inventoryLink.getAttribute("href")).toBe("/creation/customer");
    });
  });

  describe("TASK 2 — Inventory Horizontal Navbar (ModuleTabs)", () => {
    it("renders all permitted creation tabs for type='creation'", () => {
      render(
        <MemoryRouter initialEntries={["/creation/customer"]}>
          <ModuleTabs type="creation" />
        </MemoryRouter>,
      );

      expect(screen.getByRole("link", { name: "Customer" })).toBeDefined();
      expect(screen.getByRole("link", { name: "Supplier" })).toBeDefined();
      expect(screen.getByRole("link", { name: "Units & Categories" })).toBeDefined();
      expect(screen.getByRole("link", { name: "Barcode Series" })).toBeDefined();
      expect(screen.getByRole("link", { name: "Offers & Combos" })).toBeDefined();
      expect(screen.getByRole("link", { name: "Ledger" })).toBeDefined();
      expect(screen.getByRole("link", { name: "Tax & Tax Models" })).toBeDefined();
      expect(screen.getByRole("link", { name: "Users" })).toBeDefined();
      expect(screen.getByRole("link", { name: "Branch" })).toBeDefined();
    });

    it("renders purchase horizontal tabs in exact order: Purchase, Return, Order, Report, Item, Stock, Stock Adjustment", () => {
      render(
        <MemoryRouter initialEntries={["/inventory/purchase"]}>
          <ModuleTabs type="inventory" />
        </MemoryRouter>,
      );

      const links = screen.getAllByRole("link");
      const tabNames = links
        .map((l) => l.textContent?.trim())
        .filter((name) =>
          [
            "Purchase",
            "Purchase Return",
            "Purchase Order",
            "Purchase Report",
            "Item",
            "Stock",
            "Stock Adjustment",
          ].includes(name || ""),
        );

      expect(tabNames).toEqual([
        "Purchase",
        "Purchase Return",
        "Purchase Order",
        "Purchase Report",
        "Item",
        "Stock",
        "Stock Adjustment",
      ]);
    });

    it("highlights the active tab with primary blue border class", () => {
      render(
        <MemoryRouter initialEntries={["/creation/supplier"]}>
          <ModuleTabs type="creation" />
        </MemoryRouter>,
      );

      const supplierLink = screen.getByRole("link", { name: "Supplier" });
      expect(supplierLink.className).toContain("border-[#0146AD]");

      const customerLink = screen.getByRole("link", { name: "Customer" });
      expect(customerLink.className).not.toContain("border-[#0146AD]");
    });
  });

  describe("TASK 3 — Dashboard Shortcuts & Charts Redesign", () => {
    it("renders larger shortcut buttons with green POS, blue others, and '+ Add Page' in default order", () => {
      const onAction = vi.fn();
      render(
        <MemoryRouter initialEntries={["/dashboard"]}>
          <DashboardLayout config={dashboardConfig["admin"]} onAction={onAction} />
        </MemoryRouter>,
      );

      // Verify old header text is removed
      expect(screen.queryByText("Operations Dashboard")).toBeNull();
      expect(
        screen.queryByText("Today's billing, stock, and cash flow, live from your data."),
      ).toBeNull();

      // Verify all buttons in default order:
      // Purchase, Purchase Return, Sales, Sales Return, POS, Users, + Add Page
      const buttons = screen.getAllByRole("button");
      const shortcutLabels = buttons
        .map((b) => b.textContent?.trim())
        .filter((t) =>
          [
            "Purchase",
            "Purchase Return",
            "Sales",
            "Sales Return",
            "POS",
            "Users",
            "+ Add Page",
          ].includes(t || ""),
        );

      expect(shortcutLabels).toEqual([
        "Purchase",
        "Purchase Return",
        "Sales",
        "Sales Return",
        "POS",
        "Users",
        "+ Add Page",
      ]);

      const posBtn = screen.getByRole("button", { name: "POS" });
      const salesBtn = screen.getByRole("button", { name: "Sales" });
      const purchaseBtn = screen.getByRole("button", { name: "Purchase" });
      const addPageBtn = screen.getByRole("button", { name: /Add Page/i });

      // Check height: shortcuts 52px, Add Page compact 36-38px
      expect(posBtn.className).toContain("h-[52px]");
      expect(salesBtn.className).toContain("h-[52px]");
      expect(purchaseBtn.className).toContain("h-[52px]");
      expect(addPageBtn.className).toContain("h-[38px]");

      // Check colors: POS green, others blue, Add Page outlined blue
      expect(posBtn.className).toContain("bg-emerald-600");
      expect(salesBtn.className).toContain("bg-[#0146AD]");
      expect(purchaseBtn.className).toContain("bg-[#0146AD]");
      expect(addPageBtn.className).toContain("border-[#0146AD]");

      // Verify onAction trigger
      fireEvent.click(salesBtn);
      expect(onAction).toHaveBeenCalledWith("Sales");
    });

    it("renders separate Purchase Overview and Sales Overview charts side by side", () => {
      render(
        <MemoryRouter initialEntries={["/dashboard"]}>
          <DashboardLayout config={dashboardConfig["admin"]} />
        </MemoryRouter>,
      );

      // Verify both separate chart headers exist
      expect(screen.getByText("Purchase Overview")).toBeDefined();
      expect(screen.getByText("Sales Overview")).toBeDefined();

      // Verify combined chart header is gone
      expect(screen.queryByText("Sales vs Purchase")).toBeNull();
    });
  });
});
