// The 401 handling in api.ts is unchanged by the error-message work; this pins it.
import { AxiosError, type InternalAxiosRequestConfig } from "axios";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import api from "./api";
import { useAuthStore } from "../store/authStore";

const replace = vi.fn();
const originalLocation = window.location;

const rejectWith = (status: number, detail: unknown) => async (config: InternalAxiosRequestConfig) => {
  const response = { data: { detail }, status, statusText: "", headers: {}, config };
  throw new AxiosError("Request failed", "ERR_BAD_REQUEST", config, null, response);
};

beforeEach(() => {
  replace.mockReset();
  Object.defineProperty(window, "location", {
    configurable: true,
    value: { ...originalLocation, pathname: "/superAdmin", replace },
  });
  localStorage.setItem("token", "test-token");
  useAuthStore.setState({ role: "administrator" });
});

afterEach(() => {
  Object.defineProperty(window, "location", { configurable: true, value: originalLocation });
});

it("does not sign out when a sign-in request itself returns 401", async () => {
  await expect(api.post("/auth/platform/login", {}, { adapter: rejectWith(401, "Invalid credentials") })).rejects.toBeTruthy();
  expect(useAuthStore.getState().role).toBe("administrator");
  expect(localStorage.getItem("token")).toBe("test-token");
  expect(replace).not.toHaveBeenCalled();
});

it("does not sign out on a 422", async () => {
  await expect(api.get("/super_admin", { adapter: rejectWith(422, [{ msg: "bad" }]) })).rejects.toBeTruthy();
  expect(useAuthStore.getState().role).toBe("administrator");
  expect(replace).not.toHaveBeenCalled();
});

it("signs a platform user out on 401 and sends them to the platform sign-in page", async () => {
  await expect(api.get("/super_admin", { adapter: rejectWith(401, "Token expired") })).rejects.toBeTruthy();
  expect(useAuthStore.getState().role).toBeNull();
  expect(localStorage.getItem("token")).toBeNull();
  expect(replace).toHaveBeenCalledWith("/platform/login");
});
