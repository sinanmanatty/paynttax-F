// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import BillingPage from "./BillingPage";
import * as subService from "../../services/subscriptionService";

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
});
