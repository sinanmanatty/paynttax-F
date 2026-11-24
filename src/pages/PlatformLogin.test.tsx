import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const navigate = vi.fn();
vi.mock("react-router-dom", () => ({ useNavigate: () => navigate }));
vi.mock("../i18n", () => ({ useLanguage: () => ({ t: (text: string) => text }) }));
vi.mock("../services/authService", () => ({ platformLogin: vi.fn() }));

import PlatformLogin from "./PlatformLogin";
import { platformLogin } from "../services/authService";
import { useAuthStore } from "../store/authStore";

const platform = vi.mocked(platformLogin);

const submit = () => {
  render(<PlatformLogin />);
  fireEvent.change(screen.getByPlaceholderText("Email"), { target: { value: "owner@example.test" } });
  fireEvent.change(document.querySelector('input[type="password"]')!, { target: { value: "sample-password" } });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
};

beforeEach(() => {
  localStorage.clear();
  useAuthStore.getState().logout();
  vi.clearAllMocks();
});
afterEach(cleanup);

it("logs in the Administrator tier", async () => {
  platform.mockResolvedValueOnce({
    success: true, tier: "administrator", token: "test-token",
    account: { id: 7, full_name: "Administrator", email: "owner@example.test" },
  });
  submit();
  await waitFor(() => expect(navigate).toHaveBeenCalledWith("/dashboard"));
  expect(localStorage.getItem("token")).toBe("test-token");
  expect(useAuthStore.getState()).toMatchObject({ role: "administrator", userId: 7, user: "Administrator" });
});

it("logs in the Super Admin tier", async () => {
  platform.mockResolvedValueOnce({
    success: true, tier: "superAdmin", token: "sa-token",
    account: { id: 8, full_name: "Super Admin" },
  });
  submit();
  await waitFor(() => expect(navigate).toHaveBeenCalledWith("/dashboard"));
  expect(useAuthStore.getState()).toMatchObject({ role: "superAdmin", userId: 8 });
});
