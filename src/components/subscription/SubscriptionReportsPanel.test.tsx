import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import SubscriptionReportsPanel from "./SubscriptionReportsPanel";
import * as subService from "../../services/subscriptionService";

vi.mock("../../context/PrintModalContext", () => ({
  usePrintModal: () => ({ openPrintForm: vi.fn() }),
}));
vi.mock("../../utils/exportToExcel", () => ({
  exportTableToExcel: vi.fn(),
}));

describe("SubscriptionReportsPanel", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("renders customer paid rows and currency totals in payments mode", async () => {
    const spy = vi.spyOn(subService, "getSubscriptionPaymentsReport").mockResolvedValue({
      rows: [
        {
          id: 1,
          admin_id: 10,
          company_name: "Sparkle Laundry",
          country: "India",
          super_admin_id: 2,
          plan_id: 3,
          plan_code: "starter",
          plan_name: "Starter",
          billing_interval: "yearly",
          periods: 1,
          currency: "INR",
          list_amount: 10000,
          discount_amount: 2000,
          offer_id: 5,
          offer_name: "Launch 20%",
          amount: 8000,
          tax_label: "GST",
          tax_rate: 18,
          tax_amount: 1440,
          total_amount: 9440,
          method: "upi",
          paid_on: "2026-11-27",
          reference: "UTR-123",
          note: null,
          period_start: "2026-11-27T00:00:00Z",
          period_end: "2027-11-27T00:00:00Z",
          seller_name: "India Partner",
          seller_tax_number: null,
          recorded_by_role: "superAdmin",
          recorded_by_name: "Partner",
          created_at: "2026-11-27T09:00:00Z",
          voided: false,
          voided_at: null,
          void_reason: null,
        },
      ],
      totals_by_currency: [
        {
          currency: "INR",
          payment_count: 1,
          list_amount: 10000,
          discount_amount: 2000,
          net_amount: 8000,
          tax_amount: 1440,
          total_amount: 9440,
        },
      ],
    });

    render(<SubscriptionReportsPanel mode="payments" />);

    expect(await screen.findByText("Sparkle Laundry")).toBeTruthy();
    expect(screen.getByText("INR Summary")).toBeTruthy();
    expect(screen.getAllByText("INR 9,440.00").length).toBeGreaterThan(0);
    expect(screen.getByText("Launch 20%")).toBeTruthy();
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("renders expiring and trial rows in renewals mode", async () => {
    const spy = vi.spyOn(subService, "getSubscriptionRenewalsReport").mockResolvedValue({
      rows: [
        {
          admin_id: 22,
          company_name: "Fresh Wash",
          country: "India",
          contact_name: "Ali",
          contact_email: "ali@fresh.test",
          contact_phone: "+91 9999999999",
          seller_name: "India Partner",
          plan_id: 1,
          plan_name: "Free trial",
          state: "trial",
          read_only: false,
          days_left: 3,
          ends_at: "2026-11-30T00:00:00Z",
          grace_ends_at: null,
          billing_interval: null,
          currency: "INR",
        },
      ],
      counts: { expired: 0, grace: 0, trial: 1, active_expiring: 0, total: 1 },
    });

    render(<SubscriptionReportsPanel mode="renewals" />);

    expect(await screen.findByText("Fresh Wash")).toBeTruthy();
    expect(screen.getByText("Trial: 1")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Status"), { target: { value: "trial" } });
    await waitFor(() => expect(spy).toHaveBeenCalledWith({ days: 30, state: "trial" }));

    const remindSpy = vi.spyOn(subService, "sendCompanyReminder").mockResolvedValue({
      admin_id: 22,
      company_name: "Fresh Wash",
      sent_channels: ["email"],
      recipient: "ali@fresh.test",
    });
    fireEvent.click(screen.getByRole("button", { name: "Remind" }));
    await waitFor(() => expect(remindSpy).toHaveBeenCalledWith(22));
    expect(await screen.findByText(/Reminder sent to Fresh Wash via email/i)).toBeTruthy();
  });
});
