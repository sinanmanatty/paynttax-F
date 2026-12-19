import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const navigate = vi.fn();
vi.mock("react-router-dom", () => ({
  useNavigate: () => navigate,
  useSearchParams: () => [new URLSearchParams()],
}));
vi.mock("../i18n", () => ({
  useLanguage: () => ({
    // Same {{name}} interpolation as the real t().
    t: (text: string, params?: Record<string, string | number>) =>
      Object.entries(params ?? {}).reduce((out, [k, v]) => out.replaceAll(`{{${k}}}`, String(v)), text),
  }),
}));
vi.mock("../services/authService", () => ({
  getSignupOptions: vi.fn(),
  requestSignupCode: vi.fn(),
  completeSignup: vi.fn(),
  getSignupDelivery: vi.fn(),
}));

import Signup from "./Signup";
import { getSignupOptions, requestSignupCode, completeSignup, getSignupDelivery } from "../services/authService";
import type { SignupDeliveryStatus } from "../services/authService";

const mockGetOptions = vi.mocked(getSignupOptions);
const mockRequestCode = vi.mocked(requestSignupCode);
const mockComplete = vi.mocked(completeSignup);
const mockDelivery = vi.mocked(getSignupDelivery);

beforeEach(() => {
  vi.clearAllMocks();
  mockGetOptions.mockResolvedValue({
    trial_days: 14,
    available: true,
    countries: [{ name: "India", currency: "INR" }],
  });
});
afterEach(cleanup);

it("renders contact verification step first", async () => {
  render(<Signup />);

  // Should start on Step 1: Verify (Contact fields: Country, Work email, Mobile number)
  expect(await screen.findByLabelText("Work email")).toBeTruthy();
  expect(screen.getByLabelText("Mobile number")).toBeTruthy();
  expect(screen.getByLabelText("Country")).toBeTruthy();
  expect(screen.getByRole("button", { name: /send verification code/i })).toBeTruthy();

  // Company Name is NOT shown yet
  expect(screen.queryByLabelText("Company name")).toBeNull();
});

it("advances to OTP input after sending code, then to business details", async () => {
  mockRequestCode.mockResolvedValueOnce({ success: true, message: "Code sent" });

  render(<Signup />);

  // Fill contact details
  const emailInput = await screen.findByLabelText("Work email");
  const phoneInput = screen.getByLabelText("Mobile number");
  fireEvent.change(emailInput, { target: { value: "owner@company.com" } });
  fireEvent.change(phoneInput, { target: { value: "+91 9876543210" } });

  // Send code
  fireEvent.click(screen.getByRole("button", { name: /send verification code/i }));

  await waitFor(() => {
    expect(mockRequestCode).toHaveBeenCalledWith({
      email: "owner@company.com",
      phone: "+91 9876543210",
      country: "India",
    });
  });

  // Now OTP input should be visible
  expect(await screen.findByPlaceholderText("6-digit code")).toBeTruthy();

  // Enter code
  fireEvent.change(screen.getByPlaceholderText("6-digit code"), { target: { value: "123456" } });
  fireEvent.click(screen.getByRole("button", { name: /continue to business details/i }));

  // Should advance to Step 2: Business details
  expect(await screen.findByLabelText("Company name")).toBeTruthy();
  expect(screen.getByLabelText("Business type")).toBeTruthy();
});

it("completes full 3-step signup with contact verification first", async () => {
  mockRequestCode.mockResolvedValueOnce({ success: true, message: "Code sent" });
  mockComplete.mockResolvedValueOnce({
    success: true,
    tier: "admin",
    token: "trial-token",
    account: { id: 21, company_name: "Fresh Mart", custom_roles: ["ITEM"], business_category: "GROCERY" },
  } as never);

  render(<Signup />);

  // Step 1: Contact
  fireEvent.change(await screen.findByLabelText("Work email"), { target: { value: "owner@company.com" } });
  fireEvent.change(screen.getByLabelText("Mobile number"), { target: { value: "+91 9876543210" } });
  fireEvent.click(screen.getByRole("button", { name: /send verification code/i }));

  // Step 1b: Code
  fireEvent.change(await screen.findByPlaceholderText("6-digit code"), { target: { value: "123456" } });
  fireEvent.click(screen.getByRole("button", { name: /continue to business details/i }));

  // Step 2: Business
  fireEvent.change(await screen.findByLabelText("Company name"), { target: { value: "Fresh Mart" } });
  fireEvent.change(screen.getByLabelText("Business type"), { target: { value: "GROCERY" } });
  fireEvent.click(screen.getByRole("button", { name: /continue to account/i }));

  // Step 3: Account & Launch
  expect(await screen.findByLabelText("Your name")).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Your name"), { target: { value: "John Owner" } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "ValidPassword123" } });
  fireEvent.change(screen.getByLabelText("Confirm password"), { target: { value: "ValidPassword123" } });
  fireEvent.click(screen.getByRole("checkbox")); // accept terms

  fireEvent.click(screen.getByRole("button", { name: /start free trial/i }));

  await waitFor(() => {
    expect(mockComplete).toHaveBeenCalledWith({
      email: "owner@company.com",
      code: "123456",
      company_name: "Fresh Mart",
      admin_name: "John Owner",
      phone: "+91 9876543210",
      country: "India",
      business_category: "GROCERY",
      tax_number: undefined,
      password: "ValidPassword123",
      accept_terms: true,
    });
    expect(navigate).toHaveBeenCalledWith("/dashboard", { replace: true });
  });
  expect(localStorage.getItem("token")).toBe("trial-token");
});

it("only displays countries returned by options and sets matching prefix", async () => {
  mockGetOptions.mockResolvedValueOnce({
    trial_days: 14,
    available: true,
    countries: [
      { name: "Saudi Arabia", currency: "SAR", dial: "966", prefix: "+966 " },
      { name: "Qatar", currency: "QAR", dial: "974", prefix: "+974 " },
    ],
  });

  render(<Signup />);

  const countrySelect = (await screen.findByLabelText("Country")) as HTMLSelectElement;
  const options = Array.from(countrySelect.options).map((o) => o.value);
  expect(options).toEqual(["Saudi Arabia", "Qatar"]);
  expect(options).not.toContain("India");
  expect(countrySelect.value).toBe("Saudi Arabia");

  const phoneInput = screen.getByLabelText("Mobile number") as HTMLInputElement;
  expect(phoneInput.value).toBe("+966 ");
});

it("switches phone prefix when user changes country", async () => {
  mockGetOptions.mockResolvedValueOnce({
    trial_days: 14,
    available: true,
    countries: [
      { name: "India", currency: "INR", dial: "91", prefix: "+91 " },
      { name: "Saudi Arabia", currency: "SAR", dial: "966", prefix: "+966 " },
    ],
  });

  render(<Signup />);

  const countrySelect = (await screen.findByLabelText("Country")) as HTMLSelectElement;
  const phoneInput = screen.getByLabelText("Mobile number") as HTMLInputElement;

  expect(countrySelect.value).toBe("India");
  expect(phoneInput.value).toBe("+91 ");

  fireEvent.change(phoneInput, { target: { value: "+91 9876543210" } });
  expect(phoneInput.value).toBe("+91 9876543210");

  fireEvent.change(countrySelect, { target: { value: "Saudi Arabia" } });
  expect(countrySelect.value).toBe("Saudi Arabia");
  expect(phoneInput.value).toBe("+966 9876543210");
});

it("shows unavailable message when options are not available or countries empty", async () => {
  mockGetOptions.mockResolvedValueOnce({
    trial_days: 14,
    available: false,
    countries: [],
  });

  render(<Signup />);

  expect(
    await screen.findByText("Sign-up is not available right now. Please contact us.")
  ).toBeTruthy();
  expect(screen.queryByLabelText("Country")).toBeNull();
});

// ─── Sign-up code lockout fix (2026-12-10): countdowns and every code message ───

const otpError = (status: number, detail: Record<string, unknown>) =>
  Object.assign(new Error("request failed"), {
    isAxiosError: true,
    response: { status, data: { detail }, headers: {} },
  });

const fillContact = async () => {
  fireEvent.change(await screen.findByLabelText("Work email"), { target: { value: "owner@company.com" } });
  fireEvent.change(screen.getByLabelText("Mobile number"), { target: { value: "+91 9876543210" } });
};

const sendButton = () => screen.getByRole("button", { name: /send verification code|send again in/i });

it("counts down to resend after a code is sent, then lets the user resend", async () => {
  mockRequestCode.mockResolvedValue({ success: true, code: "accepted", message: "Code sent", resend_in: 15 });
  render(<Signup />);
  await fillContact();
  vi.useFakeTimers({ shouldAdvanceTime: false });
  try {
    fireEvent.click(sendButton());
    await vi.waitFor(() => expect(screen.getByText("Resend code in 0:15")).toBeTruthy());
    const resend = screen.getByRole("button", { name: "Resend code in 0:15" }) as HTMLButtonElement;
    expect(resend.disabled).toBe(true);

    await act(async () => { vi.advanceTimersByTime(5000); });
    expect(screen.getByRole("button", { name: "Resend code in 0:10" })).toBeTruthy();

    await act(async () => { vi.advanceTimersByTime(10000); });
    const ready = screen.getByRole("button", { name: "Resend code" }) as HTMLButtonElement;
    expect(ready.disabled).toBe(false);
    fireEvent.click(ready);
    await vi.waitFor(() => expect(mockRequestCode).toHaveBeenCalledTimes(2));
  } finally {
    vi.useRealTimers();
  }
});

it("shows the cooldown message and counts down from retry_after", async () => {
  mockRequestCode.mockRejectedValueOnce(otpError(429, {
    code: "resend_cooldown",
    message: "A code was sent a moment ago. You can request a new one shortly.",
    retry_after: 42,
  }));
  render(<Signup />);
  await fillContact();
  fireEvent.click(sendButton());
  expect(await screen.findByText("A code was sent a moment ago. You can request a new one shortly.")).toBeTruthy();
  const button = screen.getByRole("button", { name: /send again in 0:4[12]/i }) as HTMLButtonElement;
  expect(button.disabled).toBe(true);
});

it("a failed delivery says so and only pauses for retry_after, never hours", async () => {
  mockRequestCode.mockRejectedValueOnce(otpError(503, {
    code: "delivery_failed",
    message: "We could not send the email right now. Please try again in a minute.",
    retry_after: 30,
  }));
  render(<Signup />);
  await fillContact();
  fireEvent.click(sendButton());
  expect(await screen.findByText("We could not send the email right now. Please try again in a minute.")).toBeTruthy();
  expect(screen.getByRole("button", { name: /send again in 0:(30|29)/i })).toBeTruthy();
  expect(screen.queryByPlaceholderText("6-digit code")).toBeNull(); // no code step without a code
});

it("a rate limit shows how long to wait", async () => {
  mockRequestCode.mockRejectedValueOnce(otpError(429, {
    code: "rate_limited",
    message: "Too many requests. Please wait a few minutes and try again.",
    retry_after: 900,
  }));
  render(<Signup />);
  await fillContact();
  fireEvent.click(sendButton());
  expect(await screen.findByText(
    "Too many requests. Please wait a few minutes and try again. Try again in 15:00.",
  )).toBeTruthy();
  expect(screen.getByRole("button", { name: /send again in 1[45]:\d\d/i })).toBeTruthy();
});

it("changing the email clears the wait so another address can get a code", async () => {
  mockRequestCode.mockRejectedValueOnce(otpError(429, {
    code: "resend_cooldown", message: "A code was sent a moment ago. You can request a new one shortly.", retry_after: 50,
  }));
  render(<Signup />);
  await fillContact();
  fireEvent.click(sendButton());
  await screen.findByRole("button", { name: /send again in/i });
  fireEvent.change(screen.getByLabelText("Work email"), { target: { value: "other@company.com" } });
  expect((screen.getByRole("button", { name: /send verification code/i }) as HTMLButtonElement).disabled).toBe(false);
});

const reachFinalStep = async () => {
  mockRequestCode.mockResolvedValue({ success: true, code: "accepted", message: "Code sent", resend_in: 0 });
  render(<Signup />);
  await fillContact();
  fireEvent.click(sendButton());
  fireEvent.change(await screen.findByPlaceholderText("6-digit code"), { target: { value: "123456" } });
  fireEvent.click(screen.getByRole("button", { name: /continue to business details/i }));
  fireEvent.change(await screen.findByLabelText("Company name"), { target: { value: "Fresh Mart" } });
  fireEvent.change(screen.getByLabelText("Business type"), { target: { value: "GROCERY" } });
  fireEvent.click(screen.getByRole("button", { name: /continue to account/i }));
  fireEvent.change(await screen.findByLabelText("Your name"), { target: { value: "John Owner" } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "ValidPassword123" } });
  fireEvent.change(screen.getByLabelText("Confirm password"), { target: { value: "ValidPassword123" } });
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: /start free trial/i }));
};

it("a wrong code says how many tries are left and returns to the code step", async () => {
  mockComplete.mockRejectedValueOnce(otpError(400, {
    code: "otp_incorrect", message: "The code is incorrect.", attempts_left: 3,
  }));
  await reachFinalStep();
  expect(await screen.findByText("The code is incorrect. Attempts left: 3")).toBeTruthy();
  expect((screen.getByPlaceholderText("6-digit code") as HTMLInputElement).value).toBe("123456");
});

it("an expired code returns to the code step with resend available", async () => {
  mockComplete.mockRejectedValueOnce(otpError(400, {
    code: "otp_expired", message: "This code has expired or is no longer valid. Request a new code.",
  }));
  await reachFinalStep();
  expect(await screen.findByText("This code has expired or is no longer valid. Request a new code.")).toBeTruthy();
  expect((screen.getByPlaceholderText("6-digit code") as HTMLInputElement).value).toBe("");
  expect((screen.getByRole("button", { name: "Resend code" }) as HTMLButtonElement).disabled).toBe(false);
});

it("a used-up code says to request a new one", async () => {
  mockComplete.mockRejectedValueOnce(otpError(400, {
    code: "otp_attempts_exhausted", message: "Too many wrong codes. This code no longer works. Request a new code.",
  }));
  await reachFinalStep();
  expect(await screen.findByText("Too many wrong codes. This code no longer works. Request a new code.")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Resend code" })).toBeTruthy();
});

it("a paused code check shows the wait", async () => {
  mockComplete.mockRejectedValueOnce(otpError(429, {
    code: "rate_limited", message: "Too many requests. Please wait a few minutes and try again.", retry_after: 61,
  }));
  await reachFinalStep();
  expect(await screen.findByText(
    "Too many requests. Please wait a few minutes and try again. Try again in 1:01.",
  )).toBeTruthy();
});

// ─── Delivery tracking (2026-12-10): the page follows what happened to the email ───
// A 2xx from the email provider only means "queued". The page asks the server
// (never the provider) on the server's schedule and stops at a final answer.

const accepted = (extra: Record<string, unknown> = {}) => ({
  success: true,
  code: "accepted" as const,
  message: "We are sending a 6-digit code to your email. It is valid for 10 minutes.",
  delivery_id: "tok_123",
  delivery_status: "pending" as SignupDeliveryStatus,
  resend_in: 15,
  expires_in: 600,
  ...extra,
});

const status = (state: SignupDeliveryStatus, pollAfter: number | null, retryAfter = 0) => ({
  status: state,
  final: state === "delivered" || state === "failed" || state === "untracked",
  poll_after: pollAfter,
  retry_after: retryAfter,
});

const SENDING = "Sending your code... waiting for confirmation from the email service.";

const sendWithFakeTimers = async () => {
  render(<Signup />);
  await fillContact();
  vi.useFakeTimers({ shouldAdvanceTime: false });
  fireEvent.click(sendButton());
  await vi.waitFor(() => expect(screen.getByPlaceholderText("6-digit code")).toBeTruthy());
};

const tick = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

it("follows the email to the recipient's mail server without promising the inbox", async () => {
  mockRequestCode.mockResolvedValue(accepted());
  mockDelivery.mockResolvedValueOnce(status("pending", 3)).mockResolvedValueOnce(status("delivered", null));
  await sendWithFakeTimers();
  try {
    expect(screen.getByText(SENDING)).toBeTruthy();
    expect(screen.queryByText(/We sent a 6-digit code/)).toBeNull();
    await tick(1500);
    expect(mockDelivery).not.toHaveBeenCalled();
    await tick(600);
    expect(mockDelivery).toHaveBeenCalledTimes(1);
    expect(mockDelivery).toHaveBeenCalledWith("tok_123");
    await tick(2800);
    expect(mockDelivery).toHaveBeenCalledTimes(1); // the server said 3 s
    await tick(300);
    expect(mockDelivery).toHaveBeenCalledTimes(2);
    expect(screen.getByText(
      "Your email provider accepted the message. It usually arrives within a minute. "
      + "If you do not see it, check your spam or promotions folder.",
    )).toBeTruthy();
    await tick(600_000);
    expect(mockDelivery).toHaveBeenCalledTimes(2); // final: no more checks
    const next = screen.getByRole("button", { name: /continue to business details/i }) as HTMLButtonElement;
    expect(next.disabled).toBe(false);
  } finally {
    vi.useRealTimers();
  }
});

it("a failed delivery says so, blocks the dead code and waits only retry_after", async () => {
  mockRequestCode.mockResolvedValue(accepted({ resend_in: 0 }));
  mockDelivery.mockResolvedValueOnce(status("failed", null, 12));
  await sendWithFakeTimers();
  try {
    fireEvent.change(screen.getByPlaceholderText("6-digit code"), { target: { value: "123456" } });
    await tick(2100);
    expect(screen.getByText(
      "We could not deliver the code to this email. Check the address and request a new code.",
    )).toBeTruthy();
    const next = screen.getByRole("button", { name: /continue to business details/i }) as HTMLButtonElement;
    expect(next.disabled).toBe(true);
    expect(screen.getByRole("button", { name: /resend code in 0:1[12]/i })).toBeTruthy();
    await tick(60_000);
    expect(mockDelivery).toHaveBeenCalledTimes(1);
    const resend = screen.getByRole("button", { name: "Resend code" }) as HTMLButtonElement;
    expect(resend.disabled).toBe(false);
  } finally {
    vi.useRealTimers();
  }
});

it("checks on the server's schedule, admits when there is no confirmation, and stops when told", async () => {
  mockRequestCode.mockResolvedValue(accepted());
  mockDelivery.mockResolvedValue(status("pending", 30));
  await sendWithFakeTimers();
  try {
    await tick(2100);
    expect(mockDelivery).toHaveBeenCalledTimes(1);
    await tick(29_000);
    expect(mockDelivery).toHaveBeenCalledTimes(1);
    await tick(1_100);
    expect(mockDelivery).toHaveBeenCalledTimes(2);
    expect(screen.getByText(SENDING)).toBeTruthy();
    for (let i = 0; i < 3; i += 1) await tick(30_100); // past 2 minutes
    expect(mockDelivery).toHaveBeenCalledTimes(5);
    expect(screen.getByText(
      "No confirmation from the email service yet. If the code does not arrive, request a new one.",
    )).toBeTruthy();
    mockDelivery.mockResolvedValue(status("pending", null)); // e.g. the code expired
    await tick(30_100);
    expect(mockDelivery).toHaveBeenCalledTimes(6);
    await tick(600_000);
    expect(mockDelivery).toHaveBeenCalledTimes(6);
  } finally {
    vi.useRealTimers();
  }
});

it("shows a delay, and stops checking when the page closes", async () => {
  mockRequestCode.mockResolvedValue(accepted());
  mockDelivery.mockResolvedValue(status("delayed", 10));
  await sendWithFakeTimers();
  try {
    await tick(2100);
    expect(screen.getByText("Delivery is delayed. The code may take a few minutes to arrive.")).toBeTruthy();
    cleanup();
    await tick(600_000);
    expect(mockDelivery).toHaveBeenCalledTimes(1);
  } finally {
    vi.useRealTimers();
  }
});

it("changing the email or phone stops following the old email", async () => {
  mockRequestCode.mockResolvedValue(accepted());
  mockDelivery.mockResolvedValue(status("pending", 2));
  await sendWithFakeTimers();
  try {
    fireEvent.click(screen.getByRole("button", { name: /change email or phone/i }));
    await tick(600_000);
    expect(mockDelivery).not.toHaveBeenCalled();
    expect(screen.queryByText(SENDING)).toBeNull();
  } finally {
    vi.useRealTimers();
  }
});

it("without tracking it only says to check the email, and never asks", async () => {
  mockRequestCode.mockResolvedValue(accepted({ delivery_status: "untracked" }));
  await sendWithFakeTimers();
  try {
    expect(screen.getByText("Check your email for the 6-digit code. It is valid for 10 minutes.")).toBeTruthy();
    await tick(600_000);
    expect(mockDelivery).not.toHaveBeenCalled();
  } finally {
    vi.useRealTimers();
  }
});

it("a failed check is tried again later, and an unknown delivery stops the checks", async () => {
  mockRequestCode.mockResolvedValue(accepted());
  mockDelivery
    .mockRejectedValueOnce(Object.assign(new Error("Network Error"), { isAxiosError: true }))
    .mockRejectedValueOnce(otpError(404, { code: "not_found" }));
  await sendWithFakeTimers();
  try {
    await tick(2100);
    expect(mockDelivery).toHaveBeenCalledTimes(1);
    await tick(9_000);
    expect(mockDelivery).toHaveBeenCalledTimes(1);
    await tick(1_100);
    expect(mockDelivery).toHaveBeenCalledTimes(2);
    await tick(600_000);
    expect(mockDelivery).toHaveBeenCalledTimes(2);
    expect(screen.getByText(
      "No confirmation from the email service yet. If the code does not arrive, request a new one.",
    )).toBeTruthy();
  } finally {
    vi.useRealTimers();
  }
});
