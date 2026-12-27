import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { MemoryRouter, Route, Routes } from "react-router-dom";

// 2026-12-26: an address that matched no screen showed a blank page.
const auth = vi.hoisted(() => ({ role: null as string | null }));
vi.mock("../../store/authStore", () => ({ useAuthStore: (selector: (state: { role: string | null }) => unknown) => selector(auth) }));

import NotFoundPage from "./NotFoundPage";

afterEach(cleanup);

const at = (path: string) => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes><Route path="*" element={<NotFoundPage />} /></Routes>
  </MemoryRouter>,
);

describe("Page not found", () => {
  it("names the address and leads a signed-in user to the dashboard", () => {
    auth.role = "user";
    at("/billing/no-such-screen");
    expect(screen.getByRole("heading", { name: "Page not found" })).toBeTruthy();
    expect(screen.getByText("/billing/no-such-screen")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Go to dashboard" }).getAttribute("href")).toBe("/dashboard");
  });

  it("leads a signed-out visitor to sign in", () => {
    auth.role = null;
    at("/nowhere");
    expect(screen.getByRole("link", { name: "Go to sign in" }).getAttribute("href")).toBe("/");
  });

  it("is the last route of the app", () => {
    const routes = readFileSync(resolve(__dirname, "../../routes/AppRoutes.tsx"), "utf8");
    expect(routes).toMatch(/<Route path="\*" element={<NotFoundPage \/>} \/>\s*<\/Routes>/);
  });
});
