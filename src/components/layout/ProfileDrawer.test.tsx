import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const navigate = vi.fn();
vi.mock("react-router-dom", () => ({ useNavigate: () => navigate }));
vi.mock("../../services/profileService", () => ({
  getMyProfile: vi.fn(),
  updateMyProfile: vi.fn(),
  changeMyPassword: vi.fn(),
}));

import ProfileDrawer from "./ProfileDrawer";
import { changeMyPassword, getMyProfile, updateMyProfile } from "../../services/profileService";
import { useAuthStore } from "../../store/authStore";

const getProfile = vi.mocked(getMyProfile);
const updateProfile = vi.mocked(updateMyProfile);
const changePassword = vi.mocked(changeMyPassword);

const PROFILE = {
  id: 1, full_name: "Owner One", username: "owner", email: "owner@example.com",
  phone: "111", company_address: "", role: "administrator",
};
const NEW_PASSWORD = "Correct-horse-9";
const apiError = (status: number, detail: unknown) => ({ response: { status, data: { detail } } });

const calls: string[] = [];

beforeEach(() => {
  vi.clearAllMocks();
  calls.length = 0;
  useAuthStore.setState({ role: "administrator" });
  getProfile.mockResolvedValue({ data: PROFILE } as never);
  updateProfile.mockImplementation(async () => { calls.push("profile"); return { data: {} } as never; });
  changePassword.mockImplementation(async () => { calls.push("password"); return { data: {} } as never; });
});
afterEach(cleanup);

async function openEditForm() {
  render(<ProfileDrawer open onClose={vi.fn()} />);
  await screen.findByText("Owner One");
  fireEvent.click(screen.getByText("Edit Profile"));
  await waitFor(() => expect((screen.getByPlaceholderText("Full Name") as HTMLInputElement).value).toBe("Owner One"));
}

function type(placeholder: string, value: string) {
  fireEvent.change(screen.getByPlaceholderText(placeholder), { target: { value } });
}

function fillPassword(current: string, next: string, confirm = next) {
  fireEvent.click(screen.getByRole("button", { name: "Change Password" }));
  type("Current Password", current);
  type("New Password", next);
  type("Confirm Password", confirm);
}

const save = () => fireEvent.click(screen.getByRole("button", { name: "Update Profile" }));

it("saves the profile first, then the password, then signs out with a notice", async () => {
  await openEditForm();
  type("Full Name", "Owner Renamed");
  fillPassword("Old-password-123", NEW_PASSWORD);
  save();

  await waitFor(() => expect(navigate).toHaveBeenCalled());
  expect(calls).toEqual(["profile", "password"]);
  expect(updateProfile.mock.calls[0][0]).toMatchObject({ full_name: "Owner Renamed" });
  expect(navigate).toHaveBeenCalledWith("/platform/login", {
    replace: true,
    state: { notice: "Password changed. Sign in with your new password." },
  });
  expect(useAuthStore.getState().role).toBeNull();
});

it("refuses a short password before sending anything", async () => {
  await openEditForm();
  fillPassword("Old-password-123", "short");
  save();

  expect((await screen.findByRole("alert")).textContent).toContain("Password must be at least 12 characters");
  expect(calls).toEqual([]);
});

it("asks for the current password before sending anything", async () => {
  await openEditForm();
  fillPassword("", NEW_PASSWORD);
  save();

  expect((await screen.findByRole("alert")).textContent).toContain("Enter your current password");
  expect(calls).toEqual([]);
});

it("keeps a profile error next to its field and does not change the password", async () => {
  updateProfile.mockRejectedValueOnce(apiError(409, "This email is already in use"));
  await openEditForm();
  type("Email Address", "taken@example.com");
  fillPassword("Old-password-123", NEW_PASSWORD);
  save();

  expect((await screen.findByRole("alert")).textContent).toContain("Nothing was saved. This email is already in use");
  expect(changePassword).not.toHaveBeenCalled();
  // Shown under the email field too, and what the user typed is kept.
  expect(screen.getAllByText("This email is already in use")).toHaveLength(1);
  expect((screen.getByPlaceholderText("Email Address") as HTMLInputElement).value).toBe("taken@example.com");
  expect(navigate).not.toHaveBeenCalled();
});

it("says the profile was saved when only the password is refused, and stays signed in", async () => {
  changePassword.mockImplementationOnce(async () => {
    calls.push("password");
    throw apiError(400, "Current password is wrong");
  });
  await openEditForm();
  fillPassword("Not-my-password-1", NEW_PASSWORD);
  save();

  expect((await screen.findByRole("alert")).textContent).toContain("Profile saved, but the password was not changed: Current password is wrong");
  expect(calls).toEqual(["profile", "password"]);
  expect(navigate).not.toHaveBeenCalled();
  expect(useAuthStore.getState().role).toBe("administrator");
});

it("saves details without touching the password when none is entered", async () => {
  await openEditForm();
  type("Phone Number", "222");
  save();

  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(calls).toEqual(["profile"]);
  expect(navigate).not.toHaveBeenCalled();
});

it("shows Loading and keeps Edit Profile disabled until the profile has loaded", async () => {
  let resolve: (value: unknown) => void = () => {};
  getProfile.mockReturnValue(new Promise((r) => { resolve = r; }) as never);
  render(<ProfileDrawer open onClose={vi.fn()} />);

  expect(screen.getByRole("status").textContent).toContain("Loading profile...");
  expect((screen.getByText("Edit Profile").closest("button") as HTMLButtonElement).disabled).toBe(true);

  resolve({ data: PROFILE });
  await screen.findByText("Owner One");
  expect(screen.queryByRole("status")).toBeNull();
  expect((screen.getByText("Edit Profile").closest("button") as HTMLButtonElement).disabled).toBe(false);
});

it("shows a readable error when the profile cannot load, and Retry loads it", async () => {
  getProfile
    .mockRejectedValueOnce(apiError(422, { message: "Profile service is busy" }))
    .mockResolvedValueOnce({ data: PROFILE } as never);
  render(<ProfileDrawer open onClose={vi.fn()} />);

  expect((await screen.findByRole("alert")).textContent).toContain("Profile service is busy");
  expect(screen.getByText("Profile unavailable")).toBeTruthy();
  expect((screen.getByText("Edit Profile").closest("button") as HTMLButtonElement).disabled).toBe(true);

  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  await screen.findByText("Owner One");
  expect(screen.queryByRole("alert")).toBeNull();
  expect(getProfile).toHaveBeenCalledTimes(2);
});

it("reads the form through its onChange prop, not a window global", async () => {
  await openEditForm();
  const globals = window as unknown as Record<string, unknown>;
  expect(globals.administratorProfileSubmit).toBeUndefined();
  expect(globals.superAdminProfileSubmit).toBeUndefined();
  expect(globals.companyProfileSubmit).toBeUndefined();
});

it("saves a Super Admin's own profile from the Super Admin form", async () => {
  useAuthStore.setState({ role: "superAdmin" });
  getProfile.mockResolvedValue({ data: { ...PROFILE, role: "superAdmin", country: "India" } } as never);
  await openEditForm();
  type("Full Name", "Seller Renamed");
  save();

  await waitFor(() => expect(calls).toEqual(["profile"]));
  expect(updateProfile.mock.calls[0][0]).toEqual({
    full_name: "Seller Renamed", username: "owner", email: "owner@example.com", phone: "111",
  });
});

it("saves a company admin's own profile from the company form", async () => {
  useAuthStore.setState({ role: "admin" });
  getProfile.mockResolvedValue({
    data: { ...PROFILE, role: "admin", admin_name: "Owner One", company_name: "Chai Co", city: "Kochi" },
  } as never);
  render(<ProfileDrawer open onClose={vi.fn()} />);
  await screen.findByText("Owner One");
  fireEvent.click(screen.getByText("Edit Profile"));
  await waitFor(() => expect((screen.getByPlaceholderText("Company Name") as HTMLInputElement).value).toBe("Chai Co"));
  type("City", "Kollam");
  save();

  await waitFor(() => expect(calls).toEqual(["profile"]));
  expect(updateProfile.mock.calls[0][0]).toMatchObject({ company_name: "Chai Co", city: "Kollam" });
});
