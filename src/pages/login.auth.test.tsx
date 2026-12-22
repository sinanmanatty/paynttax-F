import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AxiosError } from "axios";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const navigate = vi.fn();
let locationState: unknown = null;
vi.mock("react-router-dom", () => ({
  useNavigate: () => navigate,
  useLocation: () => ({ state: locationState }),
}));
vi.mock("../i18n", () => ({ useLanguage: () => ({ t: (text: string) => text }) }));
vi.mock("../services/authService", () => ({
  unifiedLogin: vi.fn(),
  userLogin: vi.fn(),
}));

import Login from "./login";
import { unifiedLogin, userLogin } from "../services/authService";
import { useAuthStore } from "../store/authStore";

const unified = vi.mocked(unifiedLogin);
const user = vi.mocked(userLogin);
const rejected = (status: number, detail: string) =>
  new AxiosError("Rejected", "ERR_BAD_REQUEST", undefined, undefined, {
    status, data: { detail }, headers: {}, statusText: "", config: {} as never,
  });

const submit = () => {
  render(<Login />);
  fireEvent.change(screen.getByPlaceholderText("Email"), { target: { value: "admin@example.test" } });
  fireEvent.change(document.querySelector('input[type="password"]')!, { target: { value: "sample-password" } });
  fireEvent.click(screen.getByRole("button", { name: "Sign In" }));
};

beforeEach(() => {
  localStorage.clear();
  useAuthStore.getState().logout();
  vi.clearAllMocks();
  locationState = null;
});
afterEach(cleanup);

it("makes exactly one login request for the admin form", async () => {
  unified.mockRejectedValueOnce(rejected(401, "Invalid Email Or Password"));
  submit();
  expect(await screen.findByText("Invalid credentials")).toBeTruthy();
  expect(unified).toHaveBeenCalledOnce();
  expect(unified).toHaveBeenCalledWith("admin@example.test", "sample-password", false);
});

it("shows connection error after network failure", async () => {
  unified.mockRejectedValueOnce(new AxiosError("Network Error", "ERR_NETWORK"));
  submit();
  expect(await screen.findByText("Cannot connect to server. Check your connection and try again.")).toBeTruthy();
  expect(localStorage.getItem("token")).toBeNull();
});

it("shows the lockout message on 429", async () => {
  unified.mockRejectedValueOnce(rejected(429, "Too many attempts. Try again later."));
  submit();
  expect(await screen.findByText("Too many attempts. Try again later.")).toBeTruthy();
});

it("shows one generic message for every account that cannot sign in", async () => {
  unified.mockRejectedValueOnce(rejected(403, "Account Not Available"));
  submit();
  expect(await screen.findByText("Account Not Available")).toBeTruthy();
});

it("logs in the Administrator tier", async () => {
  unified.mockResolvedValueOnce({
    success: true, tier: "administrator", token: "test-token",
    account: { id: 7, full_name: "Administrator", email: "admin@example.test" },
  });
  submit();
  await waitFor(() => expect(navigate).toHaveBeenCalledWith("/dashboard"));
  expect(localStorage.getItem("token")).toBe("test-token");
  expect(useAuthStore.getState()).toMatchObject({ role: "administrator", userId: 7, user: "Administrator" });
});

it("logs in the Super Admin tier", async () => {
  unified.mockResolvedValueOnce({
    success: true, tier: "superAdmin", token: "sa-token",
    account: { id: 8, full_name: "Super Admin" },
  });
  submit();
  await waitFor(() => expect(navigate).toHaveBeenCalledWith("/dashboard"));
  expect(useAuthStore.getState()).toMatchObject({ role: "superAdmin", userId: 8 });
});

it("logs in the company Admin tier", async () => {
  unified.mockResolvedValueOnce({
    success: true, tier: "admin", token: "admin-token",
    account: { id: 11, company_name: "Test Tenant", custom_roles: ["ITEM"], business_category: "SUPERMARKET" },
  });
  submit();
  await waitFor(() => expect(navigate).toHaveBeenCalledWith("/dashboard"));
  expect(localStorage.getItem("token")).toBe("admin-token");
  expect(useAuthStore.getState()).toMatchObject({ role: "admin", userId: 11, permissions: ["ITEM"] });
});

it("Forgot password? opens the password reset page", () => {
  render(<Login />);
  fireEvent.click(screen.getByRole("button", { name: "Forgot password?" }));
  expect(navigate).toHaveBeenCalledWith("/forgot-password");
});

it("sends User mode company email and username to the User login endpoint", async () => {
  user.mockResolvedValueOnce({
    token: "user-token",
    user: { id: 13, username: "clerk", permissions: ["ITEM"], staff_role: "admin" },
  });
  render(<Login />);
  fireEvent.click(screen.getByRole("button", { name: "Staff member? Sign in with company email" }));
  fireEvent.change(screen.getByPlaceholderText("Company Email"), {
    target: { value: "tenant@example.com" },
  });
  fireEvent.change(screen.getByPlaceholderText("Username"), { target: { value: "clerk" } });
  fireEvent.change(document.querySelector('input[type="password"]')!, {
    target: { value: "sample-password" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Sign In" }));
  await waitFor(() => expect(navigate).toHaveBeenCalledWith("/dashboard"));
  expect(user).toHaveBeenCalledWith("tenant@example.com", "clerk", "sample-password", false);
  expect(useAuthStore.getState()).toMatchObject({ role: "user", userId: 13 });
  expect(unified).not.toHaveBeenCalled();
});

it("after sign-up shows a notice and prefills the email, never the password", () => {
  locationState = { signupEmail: "new@example.test" };
  render(<Login />);
  expect(screen.getByText("Account created. Sign in to start your free trial.")).toBeTruthy();
  expect((screen.getByPlaceholderText("Email") as HTMLInputElement).value).toBe("new@example.test");
  expect((document.querySelector('input[type="password"]') as HTMLInputElement).value).toBe("");
});

it("shows no sign-up notice on a normal visit", () => {
  render(<Login />);
  expect(screen.queryByText("Account created. Sign in to start your free trial.")).toBeNull();
});

it("opens the screen the server names for the account", async () => {
  unified.mockResolvedValueOnce({
    success: true, tier: "admin", account_type: "company_admin", landing: "/dashboard", token: "t",
    account: { id: 11, company_name: "Test Tenant", custom_roles: [], business_category: "SUPERMARKET" },
  });
  submit();
  await waitFor(() => expect(navigate).toHaveBeenCalledWith("/dashboard"));
});

it("ignores a landing path that is not on the allowlist", async () => {
  unified.mockResolvedValueOnce({
    success: true, tier: "admin", landing: "https://evil.example/", token: "t",
    account: { id: 11, company_name: "Test Tenant", custom_roles: [], business_category: "SUPERMARKET" },
  });
  submit();
  await waitFor(() => expect(navigate).toHaveBeenCalledWith("/dashboard"));
  expect(navigate).not.toHaveBeenCalledWith("https://evil.example/");
});

it("opens the kitchen screen for kitchen staff, as the server says", async () => {
  user.mockResolvedValueOnce({
    token: "user-token", landing: "/kds",
    user: { id: 14, username: "cook", permissions: [], staff_role: "kitchen_staff" },
  });
  render(<Login />);
  fireEvent.click(screen.getByRole("button", { name: "Staff member? Sign in with company email" }));
  fireEvent.change(screen.getByPlaceholderText("Company Email"), { target: { value: "tenant@example.com" } });
  fireEvent.change(screen.getByPlaceholderText("Username"), { target: { value: "cook" } });
  fireEvent.change(document.querySelector('input[type="password"]')!, { target: { value: "sample-password" } });
  fireEvent.click(screen.getByRole("button", { name: "Sign In" }));
  await waitFor(() => expect(navigate).toHaveBeenCalledWith("/kds"));
});
