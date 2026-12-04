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
vi.mock("../../services/superAdminService", () => ({ getAllSuperAdmins: vi.fn() }));

import AdminRequestsPage from "./AdminRequestsPage";
import A_reportPage from "./ReportsPage";
import { getAllAdmins } from "../../services/adminService";
import { getAllSuperAdmins } from "../../services/superAdminService";

const admins = vi.mocked(getAllAdmins);
const superAdmins = vi.mocked(getAllSuperAdmins);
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
    admins.mockResolvedValue({ data: [] } as never);
    superAdmins.mockResolvedValue({ data: [] } as never);
    renderPage();

    expect(screen.getByText("Loading report data...")).toBeTruthy();
    expect((await screen.findAllByText("No sellers yet.")).length).toBeGreaterThan(0);
  });

  it("shows a 422 list as text, then Retry loads the report", async () => {
    superAdmins
      .mockRejectedValueOnce(httpError(422, [{ loc: ["query", "country"], msg: "Field required" }]))
      .mockResolvedValueOnce({ data: [{ id: 1, full_name: "Seller One", country: "India", status: "Active" }] } as never);
    admins.mockResolvedValue({ data: [] } as never);
    renderPage();

    expect((await screen.findByRole("alert")).textContent).toContain("query.country: Field required");
    expect(screen.queryByText("No sellers yet.")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect((await screen.findAllByText("Seller One")).length).toBeGreaterThan(0);
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("Reports tabs", () => {
  it("opens the tab a link asks for, e.g. Platform audit from Settings", async () => {
    admins.mockResolvedValue({ data: [] } as never);
    superAdmins.mockResolvedValue({ data: [] } as never);
    render(
      <MemoryRouter initialEntries={[{ pathname: "/A_reports", state: { tab: "audit" } }]}>
        <A_reportPage />
      </MemoryRouter>,
    );
    expect(screen.getByText("Platform audit panel")).toBeTruthy();
  });

  it("opens the Seller report by default", async () => {
    admins.mockResolvedValue({ data: [] } as never);
    superAdmins.mockResolvedValue({ data: [] } as never);
    render(<MemoryRouter><A_reportPage /></MemoryRouter>);
    expect(screen.queryByText("Platform audit panel")).toBeNull();
    expect((await screen.findAllByText("No sellers yet.")).length).toBeGreaterThan(0);
  });
});
