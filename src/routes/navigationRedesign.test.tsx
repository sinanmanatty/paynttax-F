// @vitest-environment jsdom
import { describe, expect, it, beforeEach, afterEach, vi } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { sidebarConfig } from "../config/sidebar";
import { useAuthStore } from "../store/authStore";
import Sidebar from "../components/layout/Sidebar";
import ModuleTabs from "../components/common/ModuleTabs";
import DashboardLayout from "../components/Dashboard/DashboardLayout";
import SettingsPage from "../pages/settings/settingsPage";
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

vi.mock("../services/creations/posSettingsService", () => ({
  getPosSettings: vi.fn().mockResolvedValue({ data: { data: { allow_negative_stock: true } } }),
  updatePosSettings: vi.fn(),
}));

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
      expect(childNames).toEqual([
        "Customer",
        "Supplier",
        "Branch",
        "Warehouse",
        "Users",
        "Employee",
        "Departments",
        "Vehicle",
        "Counter",
        "Ledger",
        "Account Groups",
        "Bank",
        "Tax & Tax Models",
        "Units & Categories",
        "Barcode Series",
        "Stock Location",
        "Stock Adjustment Type",
        "Offers & Combos",
      ]);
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
    it("renders all permitted creation tabs in exact canonical order for type='creation'", () => {
      render(
        <MemoryRouter initialEntries={["/creation/customer"]}>
          <ModuleTabs type="creation" />
        </MemoryRouter>,
      );

      const links = screen.getAllByRole("link");
      const tabNames = links
        .map((l) => l.textContent?.trim())
        .filter((name) =>
          [
            "Customer",
            "Supplier",
            "Branch",
            "Users",
            "Employee",
            "Departments",
            "Vehicle",
            "Counter",
            "Ledger",
            "Account Groups",
            "Bank",
            "Tax & Tax Models",
            "Units & Categories",
            "Barcode Series",
            "Stock Location",
            "Stock Adjustment Type",
            "Offers & Combos",
          ].includes(name || ""),
        );

      expect(tabNames).toEqual([
        "Customer",
        "Supplier",
        "Branch",
        "Users",
        "Employee",
        "Departments",
        "Vehicle",
        "Counter",
        "Ledger",
        "Account Groups",
        "Bank",
        "Tax & Tax Models",
        "Units & Categories",
        "Barcode Series",
        "Stock Location",
        "Stock Adjustment Type",
        "Offers & Combos",
      ]);
    });

    it("renders purchase horizontal tabs in exact order without Debit Note", () => {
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
            "Debit Note",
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
      expect(tabNames).not.toContain("Debit Note");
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

    it("excludes Credit Note from Sales tabs and highlights Credit Note in Accounting tabs on /billing/credit-note", () => {
      // Sales header does NOT have Credit Note
      const { unmount } = render(
        <MemoryRouter initialEntries={["/billing/credit-note"]}>
          <ModuleTabs type="billing" />
        </MemoryRouter>,
      );
      expect(screen.queryByRole("link", { name: "Credit Note" })).toBeNull();
      unmount();

      // Accounting header DOES have Credit Note and highlights it
      render(
        <MemoryRouter initialEntries={["/billing/credit-note"]}>
          <ModuleTabs type="accounting" />
        </MemoryRouter>,
      );
      const creditNoteLink = screen.getByRole("link", { name: "Credit Note" });
      expect(creditNoteLink).toBeDefined();
      expect(creditNoteLink.className).toContain("border-[#0146AD]");
    });

    it("excludes Debit Note from Purchase tabs and highlights Debit Note in Accounting tabs on /inventory/debit-note", () => {
      // Purchase header does NOT have Debit Note
      const { unmount } = render(
        <MemoryRouter initialEntries={["/inventory/debit-note"]}>
          <ModuleTabs type="inventory" />
        </MemoryRouter>,
      );
      expect(screen.queryByRole("link", { name: "Debit Note" })).toBeNull();
      unmount();

      // Accounting header DOES have Debit Note and highlights it
      render(
        <MemoryRouter initialEntries={["/inventory/debit-note"]}>
          <ModuleTabs type="accounting" />
        </MemoryRouter>,
      );
      const debitNoteLink = screen.getByRole("link", { name: "Debit Note" });
      expect(debitNoteLink).toBeDefined();
      expect(debitNoteLink.className).toContain("border-[#0146AD]");
    });

    it("renders accounting horizontal tabs in exact preferred order for admin role", () => {
      render(
        <MemoryRouter initialEntries={["/accounting/journal"]}>
          <ModuleTabs type="accounting" />
        </MemoryRouter>,
      );

      const links = screen.getAllByRole("link");
      const tabNames = links
        .map((l) => l.textContent?.trim())
        .filter((name) =>
          [
            "Payment",
            "Receipt",
            "Journal",
            "Contra",
            "Petty Cash",
            "Credit Note",
            "Debit Note",
            "Bank Reconciliation",
          ].includes(name || ""),
        );

      expect(tabNames).toEqual([
        "Payment",
        "Receipt",
        "Journal",
        "Contra",
        "Petty Cash",
        "Credit Note",
        "Debit Note",
        "Bank Reconciliation",
      ]);
    });

    it("omits Bank Reconciliation from accounting tabs for non-admin users", () => {
      useAuthStore.setState({
        role: "user",
        permissions: ["ALL"],
      } as any);

      render(
        <MemoryRouter initialEntries={["/accounting/journal"]}>
          <ModuleTabs type="accounting" />
        </MemoryRouter>,
      );

      const links = screen.getAllByRole("link");
      const tabNames = links
        .map((l) => l.textContent?.trim())
        .filter((name) =>
          [
            "Payment",
            "Receipt",
            "Journal",
            "Contra",
            "Petty Cash",
            "Credit Note",
            "Debit Note",
            "Bank Reconciliation",
          ].includes(name || ""),
        );

      expect(tabNames).toEqual([
        "Payment",
        "Receipt",
        "Journal",
        "Contra",
        "Petty Cash",
        "Credit Note",
        "Debit Note",
      ]);
      expect(tabNames).not.toContain("Bank Reconciliation");
    });
  });

  describe("TASK 3 — Dashboard Shortcuts & Charts Redesign", () => {
    it("renders larger shortcut buttons with green POS and blue others in default order without '+ Add Page'", () => {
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

      // Verify all buttons in default order without '+ Add Page':
      // Purchase, Purchase Return, Sales, Sales Return, POS, Users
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
      ]);

      // Confirm '+ Add Page' button is removed from the dashboard shortcut row
      expect(screen.queryByRole("button", { name: /Add Page/i })).toBeNull();

      const posBtn = screen.getByRole("button", { name: "POS" });
      const salesBtn = screen.getByRole("button", { name: "Sales" });
      const purchaseBtn = screen.getByRole("button", { name: "Purchase" });

      // Check height: shortcuts 52px
      expect(posBtn.className).toContain("h-[52px]");
      expect(salesBtn.className).toContain("h-[52px]");
      expect(purchaseBtn.className).toContain("h-[52px]");

      // Check colors: POS green, others blue
      expect(posBtn.className).toContain("bg-emerald-600");
      expect(salesBtn.className).toContain("bg-[#0146AD]");
      expect(purchaseBtn.className).toContain("bg-[#0146AD]");

      // Verify onAction trigger
      fireEvent.click(salesBtn);
      expect(onAction).toHaveBeenCalledWith("Sales");
    });

    it("provides Dashboard Shortcuts management action under Settings", () => {
      render(
        <MemoryRouter initialEntries={["/settings/general"]}>
          <SettingsPage />
        </MemoryRouter>,
      );

      fireEvent.click(screen.getByRole("button", { name: /^Dashboard/ }));
      expect(screen.getByText(/Dashboard shortcuts/i)).toBeDefined();
      const manageLink = screen.getByRole("link", { name: /Manage/i });
      expect(manageLink.getAttribute("href")).toBe("/settings/dashboard-shortcuts");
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
