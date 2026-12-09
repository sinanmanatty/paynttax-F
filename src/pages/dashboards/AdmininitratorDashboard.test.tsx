import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("react-router-dom", () => ({ useNavigate: () => vi.fn() }));
vi.mock("../../components/layout/Layout", () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("../../i18n", () => ({ useLanguage: () => ({ t: (text: string) => text }) }));
vi.mock("../../services/adminService", () => ({ getAllAdmins: vi.fn() }));
vi.mock("../../services/superAdminService", () => ({
  getAllSuperAdmins: vi.fn(),
  getSuperAdminReport: vi.fn(),
}));

import { AdministratorDashboard } from "./AdmininitratorDashboard";
import { getAllAdmins } from "../../services/adminService";
import { getAllSuperAdmins, getSuperAdminReport } from "../../services/superAdminService";

const country = (name: string, revenue_by_currency: Record<string, number>) => ({
  country: name, superUser: "-", companies: 1, admins: 1, users: 0,
  revenue: null, currency: null, revenue_by_currency, status: "Active",
});

beforeEach(() => {
  vi.mocked(getAllAdmins).mockResolvedValue({ data: [] } as never);
  vi.mocked(getAllSuperAdmins).mockResolvedValue({ data: [] } as never);
});
afterEach(cleanup);

it("shows total revenue per currency instead of adding currencies together", async () => {
  vi.mocked(getSuperAdminReport).mockResolvedValue({
    data: [country("India", { INR: 175.3 }), country("UAE", { AED: 50, USD: 5 })],
  } as never);
  const { container } = render(<AdministratorDashboard />);

  expect(await screen.findByText("AED 50.00 · INR 175.30 · USD 5.00")).toBeTruthy();
  expect(screen.getByText("INR 175.30")).toBeTruthy();
  expect(screen.getByText("AED 50.00 · USD 5.00")).toBeTruthy();
  // Bars cannot compare amounts in different currencies, so none are drawn.
  expect(container.querySelector(".bg-\\[\\#0146AD\\].h-2")).toBeNull();
});

it("draws comparison bars when every country bills in one currency", async () => {
  vi.mocked(getSuperAdminReport).mockResolvedValue({
    data: [country("India", { INR: 200 }), country("Nepal", { INR: 50 })],
  } as never);
  const { container } = render(<AdministratorDashboard />);

  expect(await screen.findByText("INR 250.00")).toBeTruthy();
  const bars = container.querySelectorAll<HTMLElement>(".bg-\\[\\#0146AD\\].h-2");
  expect([...bars].map((bar) => bar.style.width)).toEqual(["100%", "25%"]);
});

it("shows 0.00 when no invoice is posted or paid", async () => {
  vi.mocked(getSuperAdminReport).mockResolvedValue({ data: [country("India", {})] } as never);
  render(<AdministratorDashboard />);

  expect((await screen.findAllByText("0.00")).length).toBeGreaterThan(0);
});

// P2-F01: one failed source no longer blanks the dashboard or shows 0 / 0.00 as if real.
it("keeps the other figures when the country report fails", async () => {
  vi.mocked(getAllAdmins).mockResolvedValue({
    data: [{ id: 1, company_name: "Acme", status: "Active" }],
  } as never);
  vi.mocked(getSuperAdminReport).mockRejectedValue(new Error("Network Error"));
  render(<AdministratorDashboard />);

  expect(await screen.findByText(/Could not load country report/)).toBeTruthy();
  expect(screen.getByText("Not available")).toBeTruthy(); // Total Revenue only
  expect(screen.queryByText("0.00")).toBeNull();
  expect(screen.getAllByText("1").length).toBeGreaterThan(0); // Total and Active companies still shown
  expect(screen.getByText("Country performance could not be loaded")).toBeTruthy();
});

it("shows company figures as not available when the company list fails", async () => {
  vi.mocked(getAllAdmins).mockRejectedValue(new Error("Network Error"));
  vi.mocked(getSuperAdminReport).mockResolvedValue({ data: [country("India", { INR: 10 })] } as never);
  render(<AdministratorDashboard />);

  expect(await screen.findByText(/Could not load companies/)).toBeTruthy();
  expect(screen.getAllByText("Not available")).toHaveLength(3);
  expect(screen.getAllByText("INR 10.00").length).toBeGreaterThan(0);
});
