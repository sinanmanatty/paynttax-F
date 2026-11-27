// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import BillingPage from "./BillingPage";
import * as subService from "../../services/subscriptionService";
import * as profileService from "../../services/profileService";
import * as receiptUtils from "../../utils/subscriptionReceipt";

vi.mock("../../components/layout/Layout", () => ({ default: ({ children }: any) => <div>{children}</div> }));
vi.mock("../../components/common/Breadcrumb", () => ({ default: () => null }));

const mockBillingOverview: any = {
  subscription: {
    state: "trial",
    read_only: false,
    days_left: 7,
    trial_days: 14,
    ends_at: "2026-11-27T12:00:00Z",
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
  billing: {
    currency: "INR",
    country: "India",
    tax_label: "GST",
    tax_rate: 18,
  },
  usage: {
    users: { used: 1, allowed: 2 },
    branches: { used: 1, allowed: 1 },
    warehouses: { used: 1, allowed: 1 },
  },
  payments: [],
  pending_request: null,
  contact: {
    name: "Account Manager John",
    email: "john@example.com",
    phone: "+91 9876543210",
  },
};

const mockPlans: subService.Plan[] = [
  {
    id: 10,
    code: "starter",
    name: "Starter",
    description: "For small teams",
    max_users: 5,
    max_branches: 2,
    max_warehouses: 2,
    is_active: true,
    is_sellable: true,
    sort_order: 1,
    prices: [
      { currency: "INR", billing_interval: "monthly", amount: 1000 },
      { currency: "INR", billing_interval: "yearly", amount: 10000 },
    ],
  },
];

describe("BillingPage Hybrid Subscription Flow", () => {
  beforeEach(() => {
    vi.spyOn(subService, "getBillingOverview").mockResolvedValue(mockBillingOverview);
    vi.spyOn(subService, "getActivePlans").mockResolvedValue(mockPlans);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("renders the billing overview and available plans", async () => {
    render(
      <MemoryRouter>
        <BillingPage />
      </MemoryRouter>,
    );

    expect((await screen.findAllByText("Free trial")).length).toBeGreaterThan(0);
    expect(screen.getByText("Starter")).toBeTruthy();
    expect(screen.getByText("INR 10,000.00")).toBeTruthy();
  });

  it("opens modal and allows instant self-pay checkout", async () => {
    const mockOrder: subService.SubscriptionCheckoutOrder = {
      id: 101,
      order_id: "ord_mock_test123",
      admin_id: 1,
      plan_id: 10,
      plan_name: "Starter",
      billing_interval: "yearly",
      periods: 1,
      currency: "INR",
      amount: 10000,
      tax_amount: 1800,
      total_amount: 11800,
      gateway: "mock",
      status: "pending",
      gateway_payment_id: null,
      payment_id: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const initSpy = vi.spyOn(subService, "initiateSelfPayOrder").mockResolvedValue(mockOrder);
    const confirmSpy = vi.spyOn(subService, "confirmSelfPayOrder").mockResolvedValue({
      order: { ...mockOrder, status: "completed" },
      subscription: {
        ...mockBillingOverview.subscription,
        state: "active",
        plan: mockPlans[0],
        billing_interval: "yearly",
        currency: "INR",
      },
    });

    render(
      <MemoryRouter>
        <BillingPage />
      </MemoryRouter>,
    );

    // Click "Request this plan" for Starter
    const requestBtns = await screen.findAllByRole("button", { name: /Request this plan/i });
    fireEvent.click(requestBtns[0]);

    // Modal opens showing "Starter Plan"
    expect(await screen.findByText("Starter Plan")).toBeTruthy();
    expect(screen.getByText("Pay Online (Instant)")).toBeTruthy();
    expect(screen.getByText("Bank Transfer / Invoice")).toBeTruthy();

    // Click "Proceed to Pay"
    const proceedBtn = screen.getByRole("button", { name: /Proceed to Pay/i });
    fireEvent.click(proceedBtn);

    await waitFor(() => {
      expect(initSpy).toHaveBeenCalledWith({
        plan_id: 10,
        billing_interval: "yearly",
        periods: 1,
      });
    });

    // Mock Gateway Sandbox screen appears
    expect(await screen.findByText("Mock Payment Gateway")).toBeTruthy();
    expect(screen.getByText("MOCK SANDBOX")).toBeTruthy();
    expect(screen.getByText("Ref: ord_mock_test123")).toBeTruthy();

    // Complete test payment
    const completeBtn = screen.getByRole("button", { name: /Complete Test Payment/i });
    fireEvent.click(completeBtn);

    await waitFor(() => {
      expect(confirmSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          order_id: "ord_mock_test123",
          payment_method: "mock_card",
        }),
      );
    });

    // Celebratory notice shown
    expect(await screen.findByText(/Subscription activated! Your Starter plan is now active/i)).toBeTruthy();
  });

  it("allows switching to assisted flow to send a request note", async () => {
    const requestSpy = vi.spyOn(subService, "createPlanRequest").mockResolvedValue({
      message: "Request sent successfully",
      data: {
        id: 55,
        admin_id: 1,
        company_name: "Sub Co",
        company_country: "India",
        contact_name: "Owner",
        contact_email: "owner@test.com",
        contact_phone: null,
        plan_id: 10,
        plan_name: "Starter",
        billing_interval: "yearly",
        note: "Please send proforma invoice with NEFT details",
        status: "pending",
        requested_by_name: "Owner",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        closed_at: null,
        payment_id: null,
        quote: null,
      },
    });

    render(
      <MemoryRouter>
        <BillingPage />
      </MemoryRouter>,
    );

    const requestBtns = await screen.findAllByRole("button", { name: /Request this plan/i });
    fireEvent.click(requestBtns[0]);

    // Switch to Assisted tab
    const assistedTab = await screen.findByRole("button", { name: /Bank Transfer \/ Invoice/i });
    fireEvent.click(assistedTab);

    // Note input is now visible
    const noteArea = screen.getByPlaceholderText(/Preferred payment method/i);
    fireEvent.change(noteArea, { target: { value: "Please send proforma invoice with NEFT details" } });

    // Click "Send Request"
    const sendBtn = screen.getByRole("button", { name: /Send Request/i });
    fireEvent.click(sendBtn);

    await waitFor(() => {
      expect(requestSpy).toHaveBeenCalledWith({
        plan_id: 10,
        billing_interval: "yearly",
        note: "Please send proforma invoice with NEFT details",
      });
    });

    expect(await screen.findByText("Request sent successfully")).toBeTruthy();
  });

  it("hides Pay Online and shows only the invoice flow when the server disables self-pay", async () => {
    vi.spyOn(subService, "getBillingOverview").mockResolvedValue({ ...mockBillingOverview, self_pay_enabled: false });
    const initSpy = vi.spyOn(subService, "initiateSelfPayOrder");

    render(
      <MemoryRouter>
        <BillingPage />
      </MemoryRouter>,
    );

    const requestBtns = await screen.findAllByRole("button", { name: /Request this plan/i });
    fireEvent.click(requestBtns[0]);

    expect(await screen.findByText("Starter Plan")).toBeTruthy();
    expect(screen.queryByText("Pay Online (Instant)")).toBeNull();
    expect(screen.getByText("Bank Transfer / Invoice")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Proceed to Pay/i })).toBeNull();
    expect(initSpy).not.toHaveBeenCalled();
  });

  it("allows previewing and printing a receipt from payment history", async () => {
    const payment: subService.SubscriptionPayment = {
      id: 42,
      plan_code: "starter",
      plan_name: "Starter",
      billing_interval: "yearly",
      periods: 1,
      currency: "INR",
      amount: 10000,
      list_amount: 10000,
      tax_label: "GST",
      tax_rate: 18,
      tax_amount: 1800,
      total_amount: 11800,
      seller_name: "Paynttax Technologies Pvt Ltd",
      seller_tax_number: "29ABCDE1234F1Z5",
      method: "mock_card",
      paid_on: "2026-11-26",
      reference: "SIM-REC42",
      note: "Self-pay online checkout (mock_card)",
      period_start: "2026-11-26",
      period_end: "2027-11-26",
      recorded_by_role: "admin",
      recorded_by_name: "Owner",
      created_at: "2026-11-26T10:00:00Z",
      voided: false,
      voided_at: null,
      void_reason: null,
    };

    vi.spyOn(subService, "getBillingOverview").mockResolvedValue({
      ...mockBillingOverview,
      payments: [payment],
    });
    vi.spyOn(profileService, "getMyProfile").mockResolvedValue({
      data: {
        company_name: "Ameen Supermarket",
        tax_number: "32AABCU9603R1ZM",
        email: "owner@ameen.example",
      },
    } as any);
    const printSpy = vi.spyOn(receiptUtils, "printSubscriptionReceipt").mockImplementation(() => {});

    render(
      <MemoryRouter>
        <BillingPage />
      </MemoryRouter>,
    );

    const downloadBtn = await screen.findByRole("button", { name: /Download receipt for SIM-REC42/i });
    fireEvent.click(downloadBtn);

    expect(await screen.findByText("Tax Invoice / Payment Receipt")).toBeTruthy();
    expect(screen.getByText("Paynttax Technologies Pvt Ltd")).toBeTruthy();
    expect(screen.getByText("Ameen Supermarket")).toBeTruthy();
    expect(screen.getByText("REC-00042")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Print \/ Save PDF/i }));
    expect(printSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        payment: expect.objectContaining({ id: 42, reference: "SIM-REC42" }),
      }),
    );
  });

  it("offers a direct Download Receipt button in the notice after self-pay confirmation", async () => {
    const mockOrder: subService.SubscriptionCheckoutOrder = {
      id: 202,
      order_id: "ord_mock_rec202",
      admin_id: 1,
      plan_id: 10,
      plan_name: "Starter",
      billing_interval: "yearly",
      periods: 1,
      currency: "INR",
      amount: 10000,
      tax_amount: 1800,
      total_amount: 11800,
      gateway: "mock",
      status: "pending",
      gateway_payment_id: null,
      payment_id: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    const confirmedPayment: subService.SubscriptionPayment = {
      id: 77,
      plan_code: "starter",
      plan_name: "Starter",
      billing_interval: "yearly",
      periods: 1,
      currency: "INR",
      amount: 10000,
      list_amount: 10000,
      tax_label: "GST",
      tax_rate: 18,
      tax_amount: 1800,
      total_amount: 11800,
      seller_name: "Paynttax Technologies Pvt Ltd",
      seller_tax_number: "29ABCDE1234F1Z5",
      method: "mock_card",
      paid_on: "2026-11-26",
      reference: "SIM-PAY77",
      note: "Self-pay online checkout (mock_card)",
      period_start: "2026-11-26",
      period_end: "2027-11-26",
      recorded_by_role: "admin",
      recorded_by_name: "Owner",
      created_at: "2026-11-26T10:00:00Z",
      voided: false,
      voided_at: null,
      void_reason: null,
    };

    vi.spyOn(subService, "initiateSelfPayOrder").mockResolvedValue(mockOrder);
    vi.spyOn(subService, "confirmSelfPayOrder").mockResolvedValue({
      order: { ...mockOrder, status: "completed", payment_id: 77 },
      subscription: {
        ...mockBillingOverview.subscription,
        state: "active",
        plan: mockPlans[0],
        billing_interval: "yearly",
        currency: "INR",
      },
      payment: confirmedPayment,
    });

    render(
      <MemoryRouter>
        <BillingPage />
      </MemoryRouter>,
    );

    const requestBtns = await screen.findAllByRole("button", { name: /Request this plan/i });
    fireEvent.click(requestBtns[0]);
    fireEvent.click(await screen.findByRole("button", { name: /Proceed to Pay/i }));
    fireEvent.click(await screen.findByRole("button", { name: /Complete Test Payment/i }));

    const quickReceiptBtn = await screen.findByRole("button", { name: /Download Receipt/i });
    fireEvent.click(quickReceiptBtn);

    expect(await screen.findByText("REC-00077")).toBeTruthy();
  });

  it("displays active plan offer pricing and shows list/discount lines on discounted receipts", async () => {
    const offerPlans: subService.Plan[] = [
      {
        ...mockPlans[0],
        prices: [
          {
            currency: "INR",
            billing_interval: "yearly",
            amount: 10000,
            list_amount: 10000,
            offer_amount: 8000,
            discount_amount: 2000,
            offer: {
              id: 5,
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
    ];
    const discountedPayment: subService.SubscriptionPayment = {
      id: 88,
      plan_code: "starter",
      plan_name: "Starter",
      billing_interval: "yearly",
      periods: 1,
      currency: "INR",
      amount: 8000,
      list_amount: 10000,
      discount_amount: 2000,
      offer_id: 5,
      offer_name: "Launch 20%",
      tax_label: "GST",
      tax_rate: 18,
      tax_amount: 1440,
      total_amount: 9440,
      seller_name: "Paynttax Technologies Pvt Ltd",
      seller_tax_number: null,
      method: "bank_transfer",
      paid_on: "2026-11-27",
      reference: "UTR-OFFER88",
      note: null,
      period_start: "2026-11-27",
      period_end: "2027-11-27",
      recorded_by_role: "superAdmin",
      recorded_by_name: "Partner",
      created_at: "2026-11-27T10:00:00Z",
      voided: false,
      voided_at: null,
      void_reason: null,
    };

    vi.spyOn(subService, "getActivePlans").mockResolvedValue(offerPlans);
    vi.spyOn(subService, "getBillingOverview").mockResolvedValue({
      ...mockBillingOverview,
      payments: [discountedPayment],
    });

    render(
      <MemoryRouter>
        <BillingPage />
      </MemoryRouter>,
    );

    expect(await screen.findByText("20% OFF")).toBeTruthy();
    expect(screen.getAllByText("INR 8,000.00").length).toBeGreaterThan(0);
    expect(screen.getByText("INR 10,000.00")).toBeTruthy();
    expect(screen.getByText(/Saved INR 2,000.00/i)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Request this plan/i }));
    expect(await screen.findByText("Launch 20%")).toBeTruthy();
    expect(screen.getByText("- INR 2,000.00")).toBeTruthy();
    expect(screen.getAllByText("INR 9,440.00").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: /Close/i }));

    fireEvent.click(screen.getByRole("button", { name: /Download receipt for UTR-OFFER88/i }));
    expect(await screen.findByText("List Price")).toBeTruthy();
    expect(screen.getByText("Offer (Launch 20%)")).toBeTruthy();
  });
});
