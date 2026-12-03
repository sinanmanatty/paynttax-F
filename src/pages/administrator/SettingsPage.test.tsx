import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const navigate = vi.fn();
vi.mock("react-router-dom", () => ({ useNavigate: () => navigate }));
vi.mock("../../components/layout/Layout", () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("../../components/common/Breadcrumb", () => ({ default: () => null }));
vi.mock("../../components/layout/ProfileDrawer", () => ({
  default: ({ open }: { open: boolean }) => (open ? <div>Profile drawer open</div> : null),
}));

import A_SettingsPage from "./SettingsPage";

beforeEach(() => navigate.mockReset());
afterEach(cleanup);

const card = (title: string) => screen.getByText(title).closest("button") as HTMLButtonElement;

it("lists where each platform setting is managed", () => {
  render(<A_SettingsPage />);
  for (const title of [
    "My profile and password",
    "Plans, offers and tax rates",
    "Seller billing and territory",
    "Platform audit",
  ]) {
    expect(card(title)).toBeTruthy();
  }
});

it("opens each setting where it is managed", () => {
  render(<A_SettingsPage />);
  fireEvent.click(card("Plans, offers and tax rates"));
  expect(navigate).toHaveBeenLastCalledWith("/A_plans", undefined);
  fireEvent.click(card("Seller billing and territory"));
  expect(navigate).toHaveBeenLastCalledWith("/superAdmin", undefined);
  fireEvent.click(card("Platform audit"));
  expect(navigate).toHaveBeenLastCalledWith("/A_reports", { state: { tab: "audit" } });
});

it("opens the profile drawer for profile and password", () => {
  render(<A_SettingsPage />);
  expect(screen.queryByText("Profile drawer open")).toBeNull();
  fireEvent.click(card("My profile and password"));
  expect(screen.getByText("Profile drawer open")).toBeTruthy();
  expect(navigate).not.toHaveBeenCalled();
});
