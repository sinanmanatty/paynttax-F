// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import TableGridPicker from "./TableGridPicker";

afterEach(cleanup);
const mount = (extra: Record<string, unknown>) =>
  render(<TableGridPicker tables={[]} activeKots={[]} onSelectTable={() => {}} {...(extra as object)} />);

describe("TableGridPicker request status", () => {
  it("loading: shows 'Loading tables...' and never 'No tables configured yet.'", () => {
    mount({ status: "loading" });
    expect(screen.getByText("Loading tables...")).toBeTruthy();
    expect(screen.queryByText("No tables configured yet.")).toBeNull();
  });
  it("error: shows error + Retry, not the empty message", () => {
    const onRetry = vi.fn();
    mount({ status: "error", onRetry });
    expect(screen.getByText("Could not load tables.")).toBeTruthy();
    expect(screen.queryByText("No tables configured yet.")).toBeNull();
    fireEvent.click(screen.getByText("Retry"));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
  it("ready + empty: empty message", () => {
    mount({ status: "ready" });
    expect(screen.getByText("No tables configured yet.")).toBeTruthy();
  });
  it("default status stays ready (existing callers unchanged)", () => {
    mount({});
    expect(screen.getByText("No tables configured yet.")).toBeTruthy();
  });
  it("tables present while status is loading (refresh): grid shown, no loader", () => {
    mount({ status: "loading", tables: [{ id: 1, name: "T1" }] });
    expect(screen.getByText("T1")).toBeTruthy();
    expect(screen.queryByText("Loading tables...")).toBeNull();
  });
});
