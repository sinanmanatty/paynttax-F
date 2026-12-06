import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const navigate = vi.fn();
let locationState: unknown = null;
vi.mock("react-router-dom", () => ({
  useNavigate: () => navigate,
  useLocation: () => ({ state: locationState }),
}));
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
  locationState = null;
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

it("shows the notice the app leaves when it signs the user out on purpose", () => {
  locationState = { notice: "Password changed. Sign in with your new password." };
  render(<PlatformLogin />);
  expect(screen.getByRole("status").textContent).toBe("Password changed. Sign in with your new password.");
});

it("shows no notice on a normal visit", () => {
  render(<PlatformLogin />);
  expect(screen.queryByRole("status")).toBeNull();
});

// A sign-out or a new email (AUTH-09, SA-12 / PRF-08) leaves for this page with
// a full page load, so the notice comes through sessionStorage, once.
it("shows the notice left by a full-page sign-out once", () => {
  sessionStorage.setItem("platformSignInNotice", "Signed out on every device.");
  render(<PlatformLogin />);
  expect(screen.getByRole("status").textContent).toBe("Signed out on every device.");
  expect(sessionStorage.getItem("platformSignInNotice")).toBeNull();

  cleanup();
  render(<PlatformLogin />);
  expect(screen.queryByRole("status")).toBeNull();
});

it("sends one sign-in request when the form is submitted twice in a row", async () => {
  let finish: (value: unknown) => void = () => {};
  platform.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }) as never);
  render(<PlatformLogin />);
  fireEvent.change(screen.getByPlaceholderText("Email"), { target: { value: "owner@example.test" } });
  fireEvent.change(document.querySelector('input[type="password"]')!, { target: { value: "sample-password" } });
  const form = document.querySelector("form")!;

  // AUTH-04: a double Enter (two submits before React re-renders) sends one request.
  fireEvent.submit(form);
  fireEvent.submit(form);
  expect(platform).toHaveBeenCalledTimes(1);

  const button = await screen.findByRole("button", { name: "Signing in..." });
  expect((button as HTMLButtonElement).disabled).toBe(true);
  expect(button.getAttribute("aria-busy")).toBe("true");
  fireEvent.click(button);
  expect(platform).toHaveBeenCalledTimes(1);

  finish({ success: true, tier: "administrator", token: "test-token", account: { id: 7, full_name: "Administrator" } });
  await waitFor(() => expect(navigate).toHaveBeenCalledWith("/dashboard"));
});

it("can sign in again after a failed attempt", async () => {
  platform.mockRejectedValueOnce({ response: { status: 401, data: { detail: "Invalid Email Or Password" } } });
  submit();
  await screen.findByText("Invalid credentials");
  const button = screen.getByRole("button", { name: "Sign in" }) as HTMLButtonElement;
  expect(button.disabled).toBe(false);

  platform.mockResolvedValueOnce({ success: true, tier: "superAdmin", token: "sa-token", account: { id: 8, full_name: "Super Admin" } });
  fireEvent.click(button);
  await waitFor(() => expect(platform).toHaveBeenCalledTimes(2));
  await waitFor(() => expect(navigate).toHaveBeenCalledWith("/dashboard"));
});
