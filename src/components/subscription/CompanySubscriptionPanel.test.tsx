import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import CompanySubscriptionPanel from "./CompanySubscriptionPanel";
import * as subService from "../../services/subscriptionService";

describe("CompanySubscriptionPanel Extend Trial", () => {
  afterEach(cleanup);

  it("renders Extend Free Trial for a trial company and calls extendCompanyTrial", async () => {
    const mockCompany: any = {
      subscription: {
        state: "trial",
        read_only: false,
        days_left: 3,
        trial_days: 14,
        ends_at: "2026-11-23T12:00:00Z",
        grace_ends_at: null,
        plan: {
          id: 1,
          code: "trial",
          name: "Free trial",
          max_users: 2,
          max_branches: 1,
          max_warehouses: 1,
        },
        billing_interval: null,
        currency: null,
      },
      payments: [],
      billing: {
        currency: "INR",
        country: "India",
        tax_label: "GST",
        tax_rate: 18,
      },
      pending_request: null,
    };

    const getSpy = vi.spyOn(subService, "getCompanySubscription").mockResolvedValue(mockCompany);
    const plansSpy = vi.spyOn(subService, "getActivePlans").mockResolvedValue([]);
    const extendSpy = vi.spyOn(subService, "extendCompanyTrial").mockResolvedValue({
      ...mockCompany,
      subscription: {
        ...mockCompany.subscription,
        days_left: 5,
        ends_at: "2026-11-25T12:00:00Z",
      },
    });

    render(<CompanySubscriptionPanel adminId={42} companyName="Acme Corp" />);

    expect(await screen.findByText("Acme Corp")).toBeTruthy();
    expect(screen.getByText("Extend Free Trial")).toBeTruthy();

    const select = screen.getByLabelText("Extra trial days");
    expect((select as HTMLSelectElement).value).toBe("2");

    fireEvent.change(select, { target: { value: "7" } });
    expect((select as HTMLSelectElement).value).toBe("7");

    const extendBtn = screen.getByRole("button", { name: "Extend Trial" });

    // A reason is required: nothing is sent without one.
    fireEvent.click(extendBtn);
    expect(await screen.findByText(/Enter a reason for the extension/i)).toBeTruthy();
    expect(extendSpy).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Reason for extension"), { target: { value: "Needs time to test billing" } });
    fireEvent.click(extendBtn);

    await waitFor(() => {
      expect(extendSpy).toHaveBeenCalledWith(42, 7, "Needs time to test billing");
    });

    expect(await screen.findByText(/Trial extended by 7 days/i)).toBeTruthy();

    getSpy.mockRestore();
    plansSpy.mockRestore();
    extendSpy.mockRestore();
  });

  it("prefills active plan offer price and allows Super Admin to enter an extra discount", async () => {
    const mockCompany: any = {
      subscription: {
        state: "trial",
        read_only: false,
        days_left: 5,
        trial_days: 14,
        ends_at: "2026-12-01T12:00:00Z",
        grace_ends_at: null,
        plan: { id: 1, code: "trial", name: "Free trial", max_users: 2, max_branches: 1, max_warehouses: 1 },
        billing_interval: null,
        currency: null,
      },
      payments: [],
      billing: { currency: "INR", country: "India", tax_label: "GST", tax_rate: 18 },
      pending_request: null,
    };

    const getSpy = vi.spyOn(subService, "getCompanySubscription").mockResolvedValue(mockCompany);
    const plansSpy = vi.spyOn(subService, "getActivePlans").mockResolvedValue([
      {
        id: 10,
        code: "starter",
        name: "Starter",
        description: null,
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
            amount: 1000,
            list_amount: 1000,
            offer_amount: 800,
            discount_amount: 200,
            offer: {
              id: 3,
              name: "Launch 20%",
              badge_text: "20% OFF",
              discount_type: "percentage",
              discount_value: 20,
              eligibility: "all",
              ends_at: "2026-12-31T23:59:59Z",
            },
          },
        ],
      },
    ]);
    const paySpy = vi.spyOn(subService, "recordCompanyPayment").mockResolvedValue(mockCompany);

    render(<CompanySubscriptionPanel adminId={42} companyName="Acme Corp" />);

    const amountInput = (await screen.findByLabelText(/Price before tax \(INR\)/i)) as HTMLInputElement;
    await waitFor(() => expect(amountInput.value).toBe("800.00"));
    expect(plansSpy).toHaveBeenCalledWith(42);
    expect(screen.getByText(/Offer "Launch 20%"/i)).toBeTruthy();

    // Super Admin lowers further to 700
    fireEvent.change(amountInput, { target: { value: "700" } });
    fireEvent.change(screen.getByLabelText(/Reference/i), { target: { value: "UTR-700" } });
    fireEvent.click(screen.getByRole("button", { name: /Record INR 826\.00/i }));

    await waitFor(() => {
      expect(paySpy).toHaveBeenCalledWith(
        42,
        expect.objectContaining({
          plan_id: 10,
          amount: 700,
          offer_id: 3,
          reference: "UTR-700",
        }),
      );
    });

    getSpy.mockRestore();
    plansSpy.mockRestore();
    paySpy.mockRestore();
  });
});
