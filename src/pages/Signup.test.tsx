import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const navigate = vi.fn();
vi.mock("react-router-dom", () => ({
  useNavigate: () => navigate,
  useSearchParams: () => [new URLSearchParams()],
}));
vi.mock("../i18n", () => ({ useLanguage: () => ({ t: (text: string) => text }) }));
vi.mock("../services/authService", () => ({
  getSignupOptions: vi.fn(),
  requestSignupCode: vi.fn(),
  completeSignup: vi.fn(),
}));

import Signup from "./Signup";
import { getSignupOptions, requestSignupCode, completeSignup } from "../services/authService";

const mockGetOptions = vi.mocked(getSignupOptions);
const mockRequestCode = vi.mocked(requestSignupCode);
const mockComplete = vi.mocked(completeSignup);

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
