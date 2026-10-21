// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import LedgerPage from "./LedgerPage";
import TaxModelPage from "./TaxModelPage";
import TaxPage from "./TaxPage";
import OfferCampaignsPage from "./OfferCampaignsPage";
import CreationListPage from "../../components/creation/CreationListPage";

const api = vi.hoisted(() => ({
  getAllLedgers: vi.fn(),
  getAllTaxModels: vi.fn(),
  getAllTaxes: vi.fn(),
  getAllOfferCampaigns: vi.fn(),
}));

vi.mock("../../services/creations/ledgerService", () => ({
  getAllLedgers: () => api.getAllLedgers(),
  createLedger: vi.fn(),
  updateLedger: vi.fn(),
  getCustomerById: vi.fn(),
  updateCustomer: vi.fn(),
  getSupplierById: vi.fn(),
  updateSupplier: vi.fn(),
}));

vi.mock("../../services/creations/taxModelService", () => ({
  getAllTaxModels: () => api.getAllTaxModels(),
  createTaxModel: vi.fn(),
  updateTaxModel: vi.fn(),
}));

vi.mock("../../services/creations/taxService", () => ({
  getAllTaxes: () => api.getAllTaxes(),
  createTax: vi.fn(),
  updateTax: vi.fn(),
}));

vi.mock("../../services/creations/offerCampaignService", () => ({
  getAllOfferCampaigns: () => api.getAllOfferCampaigns(),
  createOfferCampaign: vi.fn(),
  updateOfferCampaign: vi.fn(),
}));

vi.mock("../../context/PrintModalContext", () => ({
  usePrintModal: () => ({ openPrintForm: vi.fn() }),
}));

vi.mock("../../utils/exportToExcel", () => ({
  exportTableToExcel: vi.fn(),
}));

vi.mock("../../components/layout/Layout", () => ({
  default: ({ children }: any) => <div data-testid="layout">{children}</div>,
}));

vi.mock("../../components/common/Breadcrumb", () => ({
  default: () => null,
}));

vi.mock("../../components/common/mineWhiteBody", () => ({
  default: ({ children }: any) => <div>{children}</div>,
}));

vi.mock("../../store/authStore", () => ({
  useAuthStore: (selector: any) =>
    selector({
      role: "admin",
      user: { id: 1, role: "admin" },
      token: "test-token",
    }),
}));

describe("Creation Pages UI/UX Cleanup", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.getAllLedgers.mockResolvedValue({ status: true, data: [] });
    api.getAllTaxModels.mockResolvedValue({ status: true, data: [] });
    api.getAllTaxes.mockResolvedValue({ status: true, data: [] });
    api.getAllOfferCampaigns.mockResolvedValue({ status: true, data: [] });
  });

  afterEach(() => {
    cleanup();
  });

  it("LedgerPage table has Edit action, no per-row Print, and no row expander", async () => {
    api.getAllLedgers.mockResolvedValue({
      status: true,
      data: [
        {
          id: 101,
          ledger_name: "General Sales",
          ledger_code: "SL001",
          account_group: "Direct Income",
          opening_type: "credit",
          opening_balance: 0,
          status: "active",
        },
      ],
    });

    const { container } = render(
      <MemoryRouter>
        <LedgerPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getAllByText("General Sales").length).toBeGreaterThan(0);
    });

    // Edit action is present in row
    const editButtons = screen.getAllByTitle("Edit");
    expect(editButtons.length).toBeGreaterThan(0);

    // Per-row print button is NOT present in table tbody
    const tableBody = container.querySelector("tbody");
    expect(tableBody).not.toBeNull();
    const rowPrintButton = tableBody?.querySelector('button[title="Print"]');
    expect(rowPrintButton).toBeNull();

    // Row expand chevron buttons are NOT present in table tbody
    const chevronIcons = tableBody?.querySelectorAll("svg.lucide-chevron-down, svg.lucide-chevron-up");
    expect(chevronIcons?.length ?? 0).toBe(0);

    // Header print button on BillingHeaderCard is preserved
    const headerPrintButton = screen.getByRole("button", { name: /print/i });
    expect(headerPrintButton).not.toBeNull();
  });

  it("TaxModelPage table has Edit action, no per-row Print, and no row expander", async () => {
    api.getAllTaxModels.mockResolvedValue({
      status: true,
      data: [
        {
          id: 201,
          name: "Standard GST",
          code: "SGST",
          status: "Active",
        },
      ],
    });

    const { container } = render(
      <MemoryRouter>
        <TaxModelPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getAllByText("Standard GST").length).toBeGreaterThan(0);
    });

    // Edit action is present in row
    const editButtons = screen.getAllByTitle("Edit");
    expect(editButtons.length).toBeGreaterThan(0);

    // Per-row print button is NOT present in table tbody
    const tableBody = container.querySelector("tbody");
    expect(tableBody).not.toBeNull();
    const rowPrintButton = tableBody?.querySelector('button[title="Print"]');
    expect(rowPrintButton).toBeNull();

    // Row expand chevron buttons are NOT present in table tbody
    const chevronIcons = tableBody?.querySelectorAll("svg.lucide-chevron-down, svg.lucide-chevron-up");
    expect(chevronIcons?.length ?? 0).toBe(0);

    // Header print button is preserved
    const headerPrintButton = screen.getByRole("button", { name: /print/i });
    expect(headerPrintButton).not.toBeNull();
  });

  it("TaxPage table has Edit and View actions, no per-row Print, and no row expander", async () => {
    api.getAllTaxes.mockResolvedValue({
      status: true,
      data: [
        {
          id: 301,
          tax_name: "VAT 5%",
          rate: 5,
          status: "Active",
        },
      ],
    });

    const { container } = render(
      <MemoryRouter>
        <TaxPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getAllByText("VAT 5%").length).toBeGreaterThan(0);
    });

    // Edit and View actions are present in row
    expect(screen.getAllByTitle("Edit").length).toBeGreaterThan(0);
    expect(screen.getAllByRole("button", { name: /view/i }).length).toBeGreaterThan(0);

    // Per-row print button is NOT present in table tbody
    const tableBody = container.querySelector("tbody");
    expect(tableBody).not.toBeNull();
    const rowPrintButton = tableBody?.querySelector('button[title="Print"]');
    expect(rowPrintButton).toBeNull();

    // Row expand chevron buttons are NOT present in table tbody
    const chevronIcons = tableBody?.querySelectorAll("svg.lucide-chevron-down, svg.lucide-chevron-up");
    expect(chevronIcons?.length ?? 0).toBe(0);

    // Header print button is preserved
    const headerPrintButton = screen.getByRole("button", { name: /print/i });
    expect(headerPrintButton).not.toBeNull();
  });

  it("OfferCampaignsPage table has Edit and View actions, and no row expander", async () => {
    api.getAllOfferCampaigns.mockResolvedValue({
      status: true,
      data: [
        {
          id: 501,
          name: "Festive Sale 2026",
          offer_type: "DISCOUNT",
          status: "Active",
        },
      ],
    });

    const { container } = render(
      <MemoryRouter>
        <OfferCampaignsPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getAllByText("Festive Sale 2026").length).toBeGreaterThan(0);
    });

    // Edit and View actions are present in row
    expect(screen.getAllByTitle("Edit").length).toBeGreaterThan(0);
    expect(screen.getAllByRole("button", { name: /view/i }).length).toBeGreaterThan(0);

    // Row expand chevron buttons are NOT present in table tbody
    const tableBody = container.querySelector("tbody");
    expect(tableBody).not.toBeNull();
    const chevronIcons = tableBody?.querySelectorAll("svg.lucide-chevron-down, svg.lucide-chevron-up");
    expect(chevronIcons?.length ?? 0).toBe(0);
  });

  it("CreationListPage renders Edit and Delete actions, without per-row Print or expand chevrons", async () => {
    const mockGetAll = vi.fn().mockResolvedValue({
      status: true,
      data: [
        { id: 401, name: "Sample Item", code: "SMP-1", status: "Active" },
      ],
    });

    const mockConfig = {
      breadcrumbType: "unit" as const,
      entityLabel: "Unit",
      columns: [
        { key: "name", label: "Name" },
        { key: "code", label: "Code" },
      ],
      getAll: mockGetAll,
      create: vi.fn(),
      update: vi.fn(),
      remove: vi.fn(),
      FormComponent: () => null,
      printColumns: [
        { key: "name", label: "Name" },
        { key: "code", label: "Code" },
      ],
    };

    const { container } = render(
      <MemoryRouter>
        <CreationListPage config={mockConfig as any} />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getAllByText("Sample Item").length).toBeGreaterThan(0);
    });

    // Row has Edit and Delete actions
    expect(screen.getAllByTitle("Edit").length).toBeGreaterThan(0);
    expect(screen.getAllByTitle("Delete").length).toBeGreaterThan(0);

    // Per-row print button is NOT present
    const tableBody = container.querySelector("tbody");
    const rowPrintButton = tableBody?.querySelector('button[title="Print"]');
    expect(rowPrintButton).toBeNull();

    // Row expand chevron buttons are NOT present
    const chevronIcons = tableBody?.querySelectorAll("svg.lucide-chevron-down, svg.lucide-chevron-up");
    expect(chevronIcons?.length ?? 0).toBe(0);

    // Header print button is preserved
    const headerPrintButton = screen.getByRole("button", { name: /print/i });
    expect(headerPrintButton).not.toBeNull();
  });
});
