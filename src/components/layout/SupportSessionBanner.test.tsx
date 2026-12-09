// P6-F02: Exit ends the support session on the server (with the support token still
// active) before the owner is put back; a double click ends it once.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const navigate = vi.fn();
vi.mock("react-router-dom", async (original) => ({
  ...(await original<typeof import("react-router-dom")>()),
  useNavigate: () => navigate,
}));
vi.mock("../../services/adminService", () => ({ endCurrentSupportSession: vi.fn() }));

import SupportSessionBanner from "./SupportSessionBanner";
import { endCurrentSupportSession } from "../../services/adminService";
import { beginSupportSession, getSupportReturn } from "../../utils/supportSession";
import { useAuthStore } from "../../store/authStore";

const endOnServer = vi.mocked(endCurrentSupportSession);

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  localStorage.setItem("token", "owner-token");
  useAuthStore.getState().login("Owner", "administrator", ["ALL"], 1);
  beginSupportSession(
    { token: "support-token", expiresInMinutes: 10, company: { id: 7, name: "Acme", permissions: [], businessCategory: null } },
    "/companies/7",
  );
});
afterEach(cleanup);

it("ends the session on the server with the support token, then restores the owner", async () => {
  let tokenAtEnd: string | null = null;
  endOnServer.mockImplementation(async () => {
    tokenAtEnd = localStorage.getItem("token");
  });
  render(<MemoryRouter><SupportSessionBanner /></MemoryRouter>);

  fireEvent.click(screen.getByRole("button", { name: "Exit support session" }));

  await waitFor(() => expect(navigate).toHaveBeenCalledWith("/companies/7"));
  expect(tokenAtEnd).toBe("support-token");
  expect(localStorage.getItem("token")).toBe("owner-token");
  expect(getSupportReturn()).toBeNull();
});

it("a double click on Exit ends the session once", async () => {
  let finish: () => void = () => {};
  endOnServer.mockImplementation(() => new Promise<void>((resolve) => { finish = resolve; }));
  render(<MemoryRouter><SupportSessionBanner /></MemoryRouter>);

  const exit = screen.getByRole("button", { name: "Exit support session" });
  fireEvent.click(exit);
  fireEvent.click(exit);
  finish();

  await waitFor(() => expect(navigate).toHaveBeenCalledTimes(1));
  expect(endOnServer).toHaveBeenCalledTimes(1);
});
