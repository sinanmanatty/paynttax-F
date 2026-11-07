import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import POSSidebar from "./POSSidebar";

afterEach(() => {
  cleanup();
});

describe("POSSidebar reprint behavior", () => {
  const defaultProps = {
    cart: [
      {
        id: 1,
        line_key: "1::none",
        name: "Test Item",
        qty: 1,
        price: 50,
      },
    ],
    total: 50,
    updateQty: vi.fn(),
    onEditItem: vi.fn(),
    onCustomerClick: vi.fn(),
    onEmployeeClick: vi.fn(),
    onHoldClick: vi.fn(),
    onRecallClick: vi.fn(),
    onPayClick: vi.fn(),
    onReload: vi.fn(),
  };

  it("renders Pay button when not browsing", () => {
    render(<POSSidebar {...defaultProps} isBrowsing={false} />);

    const payButton = screen.getByRole("button", { name: /^Pay$/i });
    expect(payButton).toBeTruthy();
    expect(payButton.hasAttribute("disabled")).toBe(false);
    expect(screen.queryByRole("button", { name: /Reprint/i })).toBeNull();

    fireEvent.click(payButton);
    expect(defaultProps.onPayClick).toHaveBeenCalledTimes(1);
  });

  it("renders Reprint button instead of Pay when isBrowsing is true and triggers onReprint", () => {
    const onReprint = vi.fn();
    render(<POSSidebar {...defaultProps} isBrowsing={true} onReprint={onReprint} />);

    expect(screen.queryByRole("button", { name: /^Pay$/i })).toBeNull();
    const reprintButton = screen.getByRole("button", { name: /Reprint/i });
    expect(reprintButton).toBeTruthy();

    fireEvent.click(reprintButton);
    expect(onReprint).toHaveBeenCalledTimes(1);
  });

  it("labels the grand total with the tenant currency, not a hard-coded one", () => {
    render(<POSSidebar {...defaultProps} currency="AED" total={354} />);
    expect(screen.getByText(/AED 354\.00/)).toBeTruthy();
    expect(screen.queryByText(/INR 354/)).toBeNull();
  });
});
