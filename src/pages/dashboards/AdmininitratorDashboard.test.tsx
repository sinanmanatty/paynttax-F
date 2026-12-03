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
