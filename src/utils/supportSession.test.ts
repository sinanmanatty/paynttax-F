import { beforeEach, describe, expect, it } from "vitest";
import { useAuthStore } from "../store/authStore";
import { beginSupportSession, endSupportSession, getSupportReturn } from "./supportSession";

const grant = {
  token: "support-token",
  expiresInMinutes: 10,
  company: { id: 7, name: "Acme", permissions: ["POS"], businessCategory: "GROCERY" },
};

describe("support session", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("token", "owner-token");
    localStorage.setItem("user", '{"id":1}');
    useAuthStore.getState().login("Owner", "administrator", ["ALL"], 1);
  });

  it("swaps to the company token and parks the owner", () => {
    beginSupportSession(grant, "/companies/7");
    expect(localStorage.getItem("token")).toBe("support-token");
    expect(useAuthStore.getState().role).toBe("admin");
    expect(useAuthStore.getState().userId).toBe(7);
    expect(getSupportReturn()?.company).toBe("Acme");
  });

  it("restores the owner on exit and returns the page to reopen", () => {
    beginSupportSession(grant, "/companies/7");
    expect(endSupportSession()).toBe("/companies/7");
    expect(localStorage.getItem("token")).toBe("owner-token");
    expect(useAuthStore.getState().role).toBe("administrator");
    expect(useAuthStore.getState().userId).toBe(1);
    expect(getSupportReturn()).toBeNull();
  });

  it("exit with no support session open is a no-op", () => {
    expect(endSupportSession()).toBeNull();
    expect(localStorage.getItem("token")).toBe("owner-token");
  });

  it("logout clears the parked owner", () => {
    beginSupportSession(grant, "/companies/7");
    useAuthStore.getState().logout();
    expect(getSupportReturn()).toBeNull();
  });
});
