import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { Header } from "./Header";
import { useAuthStore } from "../../store/authStore";

vi.mock("../../services/profileService", () => ({ getMyProfile: vi.fn(async () => ({ data: null })) }));

const signIn = (over: object) =>
  useAuthStore.setState({ role: "admin", permissions: ["ALL"], businessCategory: "RESTAURANT", ...over } as never);
const search = (text: string) => {
  render(<Header />, { wrapper: MemoryRouter });
  fireEvent.change(screen.getAllByPlaceholderText("Search pages")[0], { target: { value: text } });
};

describe("page search", () => {
  beforeEach(() => signIn({}));
  afterEach(cleanup);

  it.each([["kitchen display", "Kitchen Display"], ["waiter", "Waiter Screen"], ["refire", "Refire Report"]])(
    "a restaurant finds '%s'", (text, page) => {
      search(text);
      expect(screen.getAllByText(page).length).toBeGreaterThan(0);
    });

  it("opens the kitchen screen first for 'kitchen', and the dashboard for 'dashboard'", () => {
    const found = () => [...document.querySelectorAll("a.block")].map((link) => link.getAttribute("href"));
    search("kitchen");
    expect(found().slice(0, 2)).toEqual(["/kds", "/kot-masters/kitchens"]);
    expect(found().filter((path) => path === "/kds")).toHaveLength(1);
    cleanup();
    search("dashboard");
    expect(found()[0]).toBe("/dashboard");
  });

  it("staff find only the screens they may open, other shops none of them", () => {
    signIn({ role: "user", permissions: ["KOT", "WAITER_SCREEN"] });
    search("screen");
    expect(screen.getAllByText("Waiter Screen").length).toBeGreaterThan(0);
    cleanup();
    search("kitchen display");
    expect(screen.queryByText("Kitchen Display")).toBeNull();
    cleanup();
    signIn({ businessCategory: "SUPERMARKET" });
    search("waiter");
    expect(screen.queryByText("Waiter Screen")).toBeNull();
  });
});
