// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import PlansPage from "./PlansPage";
import * as subService from "../../services/subscriptionService";

vi.mock("../../components/layout/Layout", () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("../../components/common/Breadcrumb", () => ({ default: () => null }));
vi.mock("../../components/subscription/TaxRatesSection", () => ({ default: () => null }));
vi.mock("../../context/ToastContext", () => ({
  useToast: () => ({ showToast: vi.fn(), success: vi.fn(), error: vi.fn() }),
}));

const activeOffer: subService.PlanOffer = {
  id: 501,
  name: "Launch 20% Off",
  badge_text: "20% OFF",
  plan_id: 2,
  plan_name: "Starter",
  discount_type: "percentage",
  discount_value: 20,
  currency: null,
  billing_interval: null,
  eligibility: "all",
  starts_at: "2026-11-20T00:00:00Z",
  ends_at: "2026-12-05T00:00:00Z",
  is_active: true,
  status: "active",
  created_at: "2026-11-20T00:00:00Z",
  updated_at: "2026-11-20T00:00:00Z",
};

const basePlans: subService.Plan[] = [
  {
    id: 1,
    code: "trial",
    name: "Free trial",
    description: "Not sold.",
    max_users: 2,
    max_branches: 1,
    max_warehouses: 1,
    is_active: true,
    is_sellable: false,
    sort_order: 0,
    prices: [],
    plan_offers: [],
  },
  {
    id: 2,
    code: "starter",
    name: "Starter",
    description: "One shop.",
    max_users: 3,
    max_branches: 1,
    max_warehouses: 1,
    is_active: true,
    is_sellable: true,
    sort_order: 1,
    prices: [
      {
        currency: "INR",
        billing_interval: "monthly",
        amount: 999,
        list_amount: 999,
        offer_amount: 799.2,
        discount_amount: 199.8,
        offer: activeOffer,
      },
      {
        currency: "INR",
        billing_interval: "yearly",
        amount: 9990,
        list_amount: 9990,
        offer_amount: 7992,
        discount_amount: 1998,
        offer: activeOffer,
      },
    ],
    plan_offers: [activeOffer],
  },
  {
    id: 3,
    code: "standard",
    name: "Business",
    description: "Growing business.",
    max_users: 10,
    max_branches: 3,
    max_warehouses: 3,
    is_active: true,
    is_sellable: true,
    sort_order: 2,
    prices: [
      { currency: "INR", billing_interval: "monthly", amount: 2499 },
      { currency: "INR", billing_interval: "yearly", amount: 24990 },
    ],
    plan_offers: [],
  },
];

describe("PlansPage integrated plan offers", () => {
  beforeEach(() => {
    vi.spyOn(subService, "getAllPlans").mockResolvedValue(basePlans);
    vi.spyOn(subService, "getAllPlanOffers").mockResolvedValue([]);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("renders active offer and strikethrough list price inside plan card", async () => {
    render(
      <MemoryRouter>
        <PlansPage />
      </MemoryRouter>,
    );

    expect(await screen.findByText("Starter")).toBeTruthy();
    expect(screen.getByText(/Launch 20% Off/)).toBeTruthy();
    expect(screen.getByText("INR 999.00")).toBeTruthy();
    expect(screen.getByText("INR 799.20")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Remove offer" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "+ Add offer" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "New offer" })).toBeTruthy();
  });

  it("lists an all-plans offer, which no plan card shows, and can pause it", async () => {
    const globalOffer = { ...activeOffer, id: 900, name: "Everyone 40", plan_id: null, plan_name: null };
    const list = vi.spyOn(subService, "getAllPlanOffers").mockResolvedValue([globalOffer]);
    const update = vi.spyOn(subService, "updatePlanOffer").mockResolvedValue({ ...globalOffer, is_active: false });

    render(
      <MemoryRouter>
        <PlansPage />
      </MemoryRouter>,
    );

    expect(await screen.findByText("Everyone 40")).toBeTruthy();
    expect(screen.getByText("All plans")).toBeTruthy();
    const plansLoads = vi.mocked(subService.getAllPlans).mock.calls.length;
    const offerLoads = list.mock.calls.length;
    fireEvent.click(screen.getByRole("button", { name: "Pause" }));

    await waitFor(() => expect(update).toHaveBeenCalledWith(900, { is_active: false }));
    // Plan cards (prices, offer badges) refresh too.
    await waitFor(() => expect(vi.mocked(subService.getAllPlans).mock.calls.length).toBeGreaterThan(plansLoads));
    expect(list.mock.calls.length).toBeGreaterThan(offerLoads);
  });

  it("adds a duration_days offer inside a plan via + Add offer and UPDATE", async () => {
    const updatePlanSpy = vi.spyOn(subService, "updatePlan").mockResolvedValue(basePlans[2]);
    const createOfferSpy = vi.spyOn(subService, "createPlanOffer").mockResolvedValue({
      ...activeOffer,
      id: 601,
      plan_id: 3,
      plan_name: "Business",
      name: "Festival 14d",
    });

    render(
      <MemoryRouter>
        <PlansPage />
      </MemoryRouter>,
    );

    const addOfferBtn = await screen.findByRole("button", { name: "+ Add offer" });
    fireEvent.click(addOfferBtn);

    const offerNameInput = screen.getByLabelText("Offer name") as HTMLInputElement;
    fireEvent.change(offerNameInput, { target: { value: "Festival 14d" } });

    const percentInput = screen.getByLabelText("Percent (%)") as HTMLInputElement;
    fireEvent.change(percentInput, { target: { value: "15" } });

    fireEvent.click(screen.getByRole("button", { name: "14d" }));
    const daysInput = screen.getByLabelText("Offer days") as HTMLInputElement;
    expect(daysInput.value).toBe("14");

    fireEvent.click(screen.getByRole("button", { name: "UPDATE" }));

    await waitFor(() => {
      expect(updatePlanSpy).toHaveBeenCalledTimes(1);
      expect(createOfferSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          plan_id: 3,
          name: "Festival 14d",
          discount_type: "percentage",
          discount_value: 15,
          duration_days: 14,
          is_active: true,
        }),
      );
    });
  });

  it("removes an offer from the plan card only after it is confirmed", async () => {
    const removeSpy = vi
      .spyOn(subService, "removePlanOffer")
      .mockResolvedValue({ id: 501, removed: true, archived: false });

    render(
      <MemoryRouter>
        <PlansPage />
      </MemoryRouter>,
    );

    const removeBtn = await screen.findByRole("button", { name: "Remove offer" });
    fireEvent.click(removeBtn);

    // OF-04: the first click only asks; nothing is removed yet.
    const dialog = await screen.findByRole("dialog");
    expect(dialog.textContent).toContain('Remove the offer "Launch 20% Off" from Starter?');
    expect(removeSpy).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Yes" }));

    await waitFor(() => {
      expect(removeSpy).toHaveBeenCalledTimes(1);
      expect(removeSpy).toHaveBeenCalledWith(501);
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("keeps the offer when the removal is cancelled", async () => {
    const removeSpy = vi
      .spyOn(subService, "removePlanOffer")
      .mockResolvedValue({ id: 501, removed: true, archived: false });

    render(
      <MemoryRouter>
        <PlansPage />
      </MemoryRouter>,
    );

    fireEvent.click(await screen.findByRole("button", { name: "Remove offer" }));
    await screen.findByRole("dialog");
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(removeSpy).not.toHaveBeenCalled();
  });
});
