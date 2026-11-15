import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AxiosError } from "axios";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const navigate = vi.fn();
vi.mock("react-router-dom", () => ({ useNavigate: () => navigate }));
vi.mock("../i18n", () => ({ useLanguage: () => ({ t: (text: string) => text }) }));
vi.mock("../services/authService", () => ({
  administratorLogin: vi.fn(),
  superAdminLogin: vi.fn(),
  adminLogin: vi.fn(),
  userLogin: vi.fn(),
}));

import Login from "./login";
import { administratorLogin, superAdminLogin, adminLogin, userLogin } from "../services/authService";
import { useAuthStore } from "../store/authStore";

const administrator = vi.mocked(administratorLogin);
const superAdmin = vi.mocked(superAdminLogin);
const admin = vi.mocked(adminLogin);
const user = vi.mocked(userLogin);
const unauthorized = () => new AxiosError("Rejected", "ERR_BAD_REQUEST", undefined, undefined, {
  status: 401, data: { detail: "Invalid Email Or Password" }, headers: {},
  statusText: "Unauthorized", config: {} as never,
});

const submit = () => {
  render(<Login />);
  fireEvent.change(screen.getByPlaceholderText("Email"), { target: { value: "admin@example.test" } });
  fireEvent.change(document.querySelector('input[type="password"]')!, { target: { value: "sample-password" } });
  fireEvent.click(screen.getByRole("button", { name: "Login to Dashboard" }));
};

beforeEach(() => {
  localStorage.clear();
  useAuthStore.getState().logout();
  vi.clearAllMocks();
});
afterEach(cleanup);

it("shows connection error and makes no fallback attempts after network failure", async () => {
  administrator.mockRejectedValueOnce(new AxiosError("Network Error", "ERR_NETWORK"));
  submit();
  expect(await screen.findByText("Cannot connect to server. Check your connection and try again.")).toBeTruthy();
  expect(superAdmin).not.toHaveBeenCalled();
  expect(admin).not.toHaveBeenCalled();
  expect(localStorage.getItem("token")).toBeNull();
});

it("falls back on rejected credentials and shows invalid credentials", async () => {
  administrator.mockRejectedValueOnce(unauthorized());
  superAdmin.mockRejectedValueOnce(unauthorized());
  admin.mockRejectedValueOnce(unauthorized());
  submit();
  expect(await screen.findByText("Invalid credentials")).toBeTruthy();
  expect(administrator).toHaveBeenCalledOnce();
  expect(superAdmin).toHaveBeenCalledOnce();
  expect(admin).toHaveBeenCalledOnce();
});

it("keeps successful Super Admin fallback after Administrator credentials are rejected", async () => {
  administrator.mockRejectedValueOnce(unauthorized());
  superAdmin.mockResolvedValueOnce({
    access_token: "fallback-token",
    super_admin: { id: 8, full_name: "Super Admin" },
  });
  submit();
  await waitFor(() => expect(navigate).toHaveBeenCalledWith("/dashboard"));
  expect(useAuthStore.getState()).toMatchObject({ role: "superAdmin", userId: 8 });
  expect(admin).not.toHaveBeenCalled();
});

it("keeps successful Administrator login and dashboard navigation", async () => {
  administrator.mockResolvedValueOnce({
    access_token: "test-token",
    administrator: { id: 7, full_name: "Administrator", email: "admin@example.test" },
  });
  submit();
  await waitFor(() => expect(navigate).toHaveBeenCalledWith("/dashboard"));
  expect(localStorage.getItem("token")).toBe("test-token");
  expect(useAuthStore.getState()).toMatchObject({ role: "administrator", userId: 7, user: "Administrator" });
  expect(superAdmin).not.toHaveBeenCalled();
  expect(admin).not.toHaveBeenCalled();
});

it("logs Admin in after expected 401 responses from other account tiers", async () => {
  administrator.mockRejectedValueOnce(unauthorized());
  superAdmin.mockRejectedValueOnce(unauthorized());
  admin.mockResolvedValueOnce({
    token: "admin-token",
    data: { id: 11, company_name: "Test Tenant", custom_roles: ["ITEM"], business_category: "SUPERMARKET" },
  });
  submit();
  await waitFor(() => expect(navigate).toHaveBeenCalledWith("/dashboard"));
  expect(localStorage.getItem("token")).toBe("admin-token");
  expect(useAuthStore.getState()).toMatchObject({ role: "admin", userId: 11, permissions: ["ITEM"] });
  expect(administrator).toHaveBeenCalledOnce();
  expect(superAdmin).toHaveBeenCalledOnce();
  expect(admin).toHaveBeenCalledOnce();
});

it("sends User mode company email and username to the User login endpoint", async () => {
  user.mockResolvedValueOnce({
    token: "user-token",
    user: { id: 13, username: "clerk", permissions: ["ITEM"], staff_role: "admin" },
  });
  render(<Login />);
  fireEvent.click(screen.getByRole("button", { name: "USER" }));
  fireEvent.change(screen.getByPlaceholderText("Company Email"), {
    target: { value: "tenant@example.com" },
  });
  fireEvent.change(screen.getByPlaceholderText("Username"), { target: { value: "clerk" } });
  fireEvent.change(document.querySelector('input[type="password"]')!, {
    target: { value: "sample-password" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Login to Dashboard" }));
  await waitFor(() => expect(navigate).toHaveBeenCalledWith("/dashboard"));
  expect(user).toHaveBeenCalledWith("tenant@example.com", "clerk", "sample-password");
  expect(useAuthStore.getState()).toMatchObject({ role: "user", userId: 13 });
  expect(administrator).not.toHaveBeenCalled();
});
