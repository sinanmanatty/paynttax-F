// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import CancelVoucherDialog from "../../components/common/CancelVoucherDialog";

afterEach(cleanup);

describe("cancel invoice dialog", () => {
  it("needs a reason before the invoice can be cancelled", () => {
    const onConfirm = vi.fn();
    render(
      <CancelVoucherDialog voucherNo="INV-0007" busy={false} onClose={vi.fn()} onConfirm={onConfirm}
        keepLabel="Keep invoice" confirmLabel="Cancel invoice" />,
    );
    const confirm = screen.getByRole("button", { name: "Cancel invoice" }) as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);

    fireEvent.change(screen.getByRole("textbox"), { target: { value: "  Wrong table " } });
    fireEvent.click(confirm);

    expect(onConfirm).toHaveBeenCalledWith("Wrong table");
  });
});
