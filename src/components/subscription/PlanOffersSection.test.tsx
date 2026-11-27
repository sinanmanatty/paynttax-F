import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import PlanOffersSection from "./PlanOffersSection";
import * as subService from "../../services/subscriptionService";

const plans: subService.Plan[] = [
  {
    id: 1,
    code: "trial",
    name: "Free trial",
    description: null,
    max_users: 2,
    max_branches: 1,
    max_warehouses: 1,
    is_active: true,
    is_sellable: false,
    sort_order: 0,
    prices: [],
  },
  {
    id: 2,
    code: "starter",
    name: "Starter",
    description: null,
    max_users: 3,
    max_branches: 1,
    max_warehouses: 1,
    is_active: true,
    is_sellable: true,
    sort_order: 10,
    prices: [{ currency: "INR", billing_interval: "monthly", amount: 999 }],
  },
];

describe("PlanOffersSection", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("lists offers, validates flat currency requirement, and creates a new offer", async () => {
    const existingOffer: subService.PlanOffer = {
      id: 11,
      name: "Diwali Sale",
      badge_text: "20% OFF",
      plan_id: 2,
      plan_name: "Starter",
      billing_interval: "yearly",
      currency: null,
      discount_type: "percentage",
      discount_value: 20,
      eligibility: "all",
      starts_at: "2026-11-01T00:00:00Z",
      ends_at: "2026-12-01T00:00:00Z",
      is_active: true,
      status: "active",
      created_at: "2026-11-01T00:00:00Z",
      updated_at: "2026-11-01T00:00:00Z",
    };
    const getSpy = vi.spyOn(subService, "getAllPlanOffers").mockResolvedValue([existingOffer]);
    const createSpy = vi.spyOn(subService, "createPlanOffer").mockResolvedValue({
      ...existingOffer,
      id: 12,
      name: "Welcome 25%",
    });

    render(<PlanOffersSection plans={plans} />);
    expect(await screen.findByText("Diwali Sale")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "New offer" }));
    fireEvent.change(screen.getByLabelText("Offer name"), { target: { value: "Welcome 25%" } });
    fireEvent.change(screen.getByLabelText("Discount type"), { target: { value: "flat" } });
    fireEvent.change(screen.getByLabelText("Amount"), { target: { value: "200" } });

    // Flat offer without currency shows validation error
    fireEvent.click(screen.getByRole("button", { name: "CREATE" }));
    expect(await screen.findByText(/Currency is required for flat-amount offers/i)).toBeTruthy();
    expect(createSpy).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/Currency/i), { target: { value: "INR" } });
    fireEvent.click(screen.getByRole("button", { name: "CREATE" }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "Welcome 25%",
          discount_type: "flat",
          discount_value: 200,
          currency: "INR",
        }),
      );
    });
    expect(getSpy).toHaveBeenCalledTimes(2);
  });
});
