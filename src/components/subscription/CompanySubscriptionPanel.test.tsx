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
    fireEvent.click(extendBtn);

    await waitFor(() => {
      expect(extendSpy).toHaveBeenCalledWith(42, 7);
    });

    expect(await screen.findByText(/Trial extended by 7 days/i)).toBeTruthy();

    getSpy.mockRestore();
    plansSpy.mockRestore();
    extendSpy.mockRestore();
  });
});
