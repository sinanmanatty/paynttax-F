// Requests and Seller report: loading, empty and failed loads look different.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../components/layout/Layout", () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("../../components/common/Breadcrumb", () => ({ default: () => null }));
vi.mock("../../context/PrintModalContext", () => ({ usePrintModal: () => ({ openPrintForm: vi.fn() }) }));
vi.mock("../../components/subscription/CompanySubscriptionPanel", () => ({ default: () => null }));
vi.mock("../../components/subscription/SubscriptionReportsPanel", () => ({ default: () => null }));
vi.mock("./PlatformAuditPage", () => ({ PlatformAuditPanel: () => <div>Platform audit panel</div> }));
vi.mock("react-hot-toast", () => ({ default: { success: vi.fn(), error: vi.fn() } }));
vi.mock("../../services/adminService", () => ({ getAllAdmins: vi.fn(), updateAdmin: vi.fn() }));
vi.mock("../../services/superAdminService", () => ({ getAllSuperAdmins: vi.fn(), getSellerReport: vi.fn() }));

import AdminRequestsPage from "./AdminRequestsPage";
import A_reportPage from "./ReportsPage";
import { getAllAdmins } from "../../services/adminService";
import { getAllSuperAdmins, getSellerReport } from "../../services/superAdminService";

const admins = vi.mocked(getAllAdmins);
const superAdmins = vi.mocked(getAllSuperAdmins);
const sellerReport = vi.mocked(getSellerReport);
const httpError = (status: number, detail: unknown) => ({ response: { status, data: { detail } } });

beforeEach(() => {
  vi.clearAllMocks();
});
afterEach(cleanup);

describe("Requests", () => {
  const renderPage = () => render(<MemoryRouter><AdminRequestsPage /></MemoryRouter>);

  it("says there are no requests when the list is empty", async () => {
    admins.mockResolvedValue({ data: [] } as never);
    superAdmins.mockResolvedValue({ data: [] } as never);
    renderPage();

    expect((await screen.findAllByText("No company requests yet.")).length).toBeGreaterThan(0);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows the error instead of an empty table, and Retry loads the rows", async () => {
    admins
      .mockRejectedValueOnce(httpError(500, { message: "Database is starting up" }))
      .mockResolvedValueOnce({
        data: [{ id: 9, company_name: "Chai Co", admin_name: "Owner", status: "Requested", super_admin_id: null }],
      } as never);
    superAdmins.mockResolvedValue({ data: [] } as never);
    renderPage();

    expect((await screen.findByRole("alert")).textContent).toContain("Database is starting up");
    expect(screen.queryByText("No company requests yet.")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect((await screen.findAllByText("Chai Co")).length).toBeGreaterThan(0);
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("Seller report", () => {
  const renderPage = () => render(<MemoryRouter><A_reportPage /></MemoryRouter>);

  it("shows Loading, then says there are no sellers when the list is empty", async () => {
    sellerReport.mockResolvedValue({ data: [] } as never);
    renderPage();

    expect(screen.getByText("Loading report data...")).toBeTruthy();
    expect((await screen.findAllByText("No sellers yet.")).length).toBeGreaterThan(0);
  });

  it("shows a 422 list as text, then Retry loads the report", async () => {
    sellerReport
      .mockRejectedValueOnce(httpError(422, [{ loc: ["query", "country"], msg: "Field required" }]))
      .mockResolvedValueOnce({ data: [{ id: 1, superUser: "Seller One", country: "India", status: "Active" }] } as never);
    renderPage();

    expect((await screen.findByRole("alert")).textContent).toContain("query.country: Field required");
    expect(screen.queryByText("No sellers yet.")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect((await screen.findAllByText("Seller One")).length).toBeGreaterThan(0);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows each seller's companies, users and revenue from the server, currencies apart", async () => {
    sellerReport.mockResolvedValue({
      data: [
        { id: 7, country: "India", superUser: "Seller India", companies: 2, admins: 2, users: 3,
          revenue_by_currency: { INR: 170.5 }, status: "Active" },
        { id: 9, country: "UAE", superUser: "Seller UAE", companies: 2, admins: 2, users: 1,
          revenue_by_currency: { AED: 40, USD: 5 }, status: "Active" },
        { id: 10, country: "India", superUser: "Seller Empty", companies: 0, admins: 0, users: 0,
          revenue_by_currency: {}, status: "Suspended" },
      ],
    } as never);
    renderPage();

    expect((await screen.findAllByText("INR 170.50")).length).toBeGreaterThan(0);
    expect(screen.getAllByText("AED 40.00 · USD 5.00").length).toBeGreaterThan(0);
    expect(screen.getAllByText("0.00").length).toBeGreaterThan(0);
    expect(screen.queryByText("-", { selector: "td" })).toBeNull();
    // The report no longer derives counts from the company list on the client.
    expect(admins).not.toHaveBeenCalled();
    expect(superAdmins).not.toHaveBeenCalled();
  });
});

describe("Reports tabs", () => {
  it("opens the tab a link asks for, e.g. Platform audit from Settings", async () => {
    sellerReport.mockResolvedValue({ data: [] } as never);
    render(
      <MemoryRouter initialEntries={[{ pathname: "/A_reports", state: { tab: "audit" } }]}>
        <A_reportPage />
      </MemoryRouter>,
    );
    expect(screen.getByText("Platform audit panel")).toBeTruthy();
  });

  it("opens the Seller report by default", async () => {
    sellerReport.mockResolvedValue({ data: [] } as never);
    render(<MemoryRouter><A_reportPage /></MemoryRouter>);
    expect(screen.queryByText("Platform audit panel")).toBeNull();
    expect((await screen.findAllByText("No sellers yet.")).length).toBeGreaterThan(0);
  });
});
