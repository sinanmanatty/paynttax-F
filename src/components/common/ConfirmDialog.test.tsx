// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import ConfirmDialog from "./ConfirmDialog";

afterEach(cleanup);

describe("ConfirmDialog", () => {
  it("renders nothing while closed", () => {
    render(<ConfirmDialog open={false} message="m" onCancel={vi.fn()} onConfirm={vi.fn()} />);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("shows the message and the custom button labels", () => {
    render(
      <ConfirmDialog open title="Kitchen not ready" message="2 item(s) not marked ready" confirmLabel="Bill anyway"
        cancelLabel="Wait" onCancel={vi.fn()} onConfirm={vi.fn()} />,
    );
    expect(screen.getByRole("dialog", { name: "Kitchen not ready" })).toBeDefined();
    expect(screen.getByText("2 item(s) not marked ready")).toBeDefined();
    expect(screen.getByRole("button", { name: "Bill anyway" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Wait" })).toBeDefined();
  });

  it("confirms and cancels through the right buttons", () => {
    const onCancel = vi.fn();
    const onConfirm = vi.fn();
    render(<ConfirmDialog open message="m" onCancel={onCancel} onConfirm={onConfirm} />);
    fireEvent.click(screen.getByRole("button", { name: "Yes" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "No" }));
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onCancel).toHaveBeenCalledTimes(2);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});
