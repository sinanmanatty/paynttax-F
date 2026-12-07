import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const navigate = vi.fn();
vi.mock("react-router-dom", () => ({ useNavigate: () => navigate }));
vi.mock("../../services/profileService", () => ({
  getMyProfile: vi.fn(),
  updateMyProfile: vi.fn(),
  changeMyPassword: vi.fn(),
}));
vi.mock("../../services/authService", () => ({ signOutEverywhere: vi.fn() }));
// A platform sign-out or a new email leaves with a full page load (see utils/platformSignOut).
vi.mock("../../utils/platformSignOut", () => ({ leaveForPlatformLogin: vi.fn() }));

import ProfileDrawer from "./ProfileDrawer";
import { changeMyPassword, getMyProfile, updateMyProfile } from "../../services/profileService";
import { signOutEverywhere } from "../../services/authService";
import { leaveForPlatformLogin } from "../../utils/platformSignOut";
import { useAuthStore } from "../../store/authStore";

const getProfile = vi.mocked(getMyProfile);
const updateProfile = vi.mocked(updateMyProfile);
const changePassword = vi.mocked(changeMyPassword);
const serverSignOut = vi.mocked(signOutEverywhere);
const leave = vi.mocked(leaveForPlatformLogin);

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
  updateProfile.mockRejectedValueOnce(apiError(409, "This username is already in use"));
  await openEditForm();
  type("Username", "taken_name");
  fillPassword("Old-password-123", NEW_PASSWORD);
  save();

  expect((await screen.findByRole("alert")).textContent).toContain("Nothing was saved. This username is already in use");
  expect(changePassword).not.toHaveBeenCalled();
  // Shown under the username field too, and what the user typed is kept.
  expect(screen.getAllByText("This username is already in use")).toHaveLength(1);
  expect((screen.getByPlaceholderText("Username") as HTMLInputElement).value).toBe("taken_name");
  expect(navigate).not.toHaveBeenCalled();
});

it("keeps you signed in when a new email is refused", async () => {
  updateProfile.mockRejectedValueOnce(apiError(409, "This email is already in use"));
  await openEditForm();
  type("Email Address", "taken@example.com");
  save();

  expect((await screen.findByRole("alert")).textContent).toContain("Nothing was saved. This email is already in use");
  expect(screen.getAllByText("This email is already in use")).toHaveLength(1);
  expect((screen.getByPlaceholderText("Email Address") as HTMLInputElement).value).toBe("taken@example.com");
  expect(navigate).not.toHaveBeenCalled();
  expect(leave).not.toHaveBeenCalled();
  expect(useAuthStore.getState().role).toBe("administrator");
});

// SA-12 / PRF-08: a new email ends every session of the account, this one included.
it("signs out after your own email change and says to sign in with the new email", async () => {
  updateProfile.mockImplementationOnce(async () => {
    calls.push("profile");
    return { data: { success: true, message: "Email updated. Sign in again with your new email.", signed_out: true } } as never;
  });
  await openEditForm();
  type("Email Address", "renamed@example.com");
  save();

  await waitFor(() => expect(leave).toHaveBeenCalled());
  expect(updateProfile.mock.calls[0][0]).toMatchObject({ email: "renamed@example.com" });
  expect(leave).toHaveBeenCalledWith("Email updated. Sign in again with your new email.");
  expect(navigate).not.toHaveBeenCalled();
  expect(useAuthStore.getState().role).toBeNull();
  expect(calls).toEqual(["profile"]);
  expect(getProfile).toHaveBeenCalledTimes(1);
});

it("signs a Super Admin out after their own email change", async () => {
  useAuthStore.setState({ role: "superAdmin" });
  getProfile.mockResolvedValue({ data: { ...PROFILE, role: "superAdmin", country: "India" } } as never);
  updateProfile.mockResolvedValueOnce({ data: { success: true, signed_out: true } } as never);
  await openEditForm();
  type("Email", "seller.renamed@example.com");
  save();

  await waitFor(() => expect(leave).toHaveBeenCalledWith("Email updated. Sign in again with your new email."));
  expect(useAuthStore.getState().role).toBeNull();
});

it("refuses a new email and a new password in one save, before sending anything", async () => {
  await openEditForm();
  type("Email Address", "renamed@example.com");
  fillPassword("Old-password-123", NEW_PASSWORD);
  save();

  const message = "Save the new email first, then change your password: a new email signs you out.";
  expect((await screen.findByRole("alert")).textContent).toContain(message);
  // At the top of the form and under the email field.
  expect(screen.getAllByText(message)).toHaveLength(2);
  expect(calls).toEqual([]);
  expect(navigate).not.toHaveBeenCalled();
  expect(leave).not.toHaveBeenCalled();
});

it("treats a change of letter case as the same email", async () => {
  await openEditForm();
  type("Email Address", "  OWNER@Example.com ");
  fillPassword("Old-password-123", NEW_PASSWORD);
  save();

  await waitFor(() => expect(navigate).toHaveBeenCalled());
  expect(calls).toEqual(["profile", "password"]);
  expect(navigate).toHaveBeenCalledWith("/platform/login", {
    replace: true,
    state: { notice: "Password changed. Sign in with your new password." },
  });
});

// AUTH-09: signing out also ends the session on the server.
async function signOut() {
  render(<ProfileDrawer open onClose={vi.fn()} />);
  await screen.findByText("Owner One");
  fireEvent.click(screen.getByRole("button", { name: "Sign Out" }));
  const dialog = await screen.findByRole("dialog");
  return dialog;
}

it("signs an Administrator out on the server and on every device", async () => {
  serverSignOut.mockResolvedValueOnce({ success: true, message: "Signed out on every device", sessions_ended: true });
  const dialog = await signOut();
  expect(dialog.textContent).toContain("This signs you out on every device.");

  fireEvent.click(screen.getByRole("button", { name: "Yes" }));

  await waitFor(() => expect(leave).toHaveBeenCalled());
  expect(serverSignOut).toHaveBeenCalledTimes(1);
  expect(leave).toHaveBeenCalledWith("Signed out on every device.");
  expect(navigate).not.toHaveBeenCalled();
  expect(useAuthStore.getState().role).toBeNull();
  expect(localStorage.getItem("token")).toBeNull();
});

it("signs a Super Admin out on the server too", async () => {
  useAuthStore.setState({ role: "superAdmin" });
  serverSignOut.mockResolvedValueOnce({ success: true, message: "Signed out on every device", sessions_ended: true });
  await signOut();
  fireEvent.click(screen.getByRole("button", { name: "Yes" }));

  await waitFor(() => expect(leave).toHaveBeenCalledWith("Signed out on every device."));
  expect(serverSignOut).toHaveBeenCalledTimes(1);
  expect(useAuthStore.getState().role).toBeNull();
});

it("still signs out here when the server sign-out fails", async () => {
  localStorage.setItem("token", "old-token");
  serverSignOut.mockRejectedValueOnce(apiError(401, "Invalid Or Expired Token"));
  await signOut();
  fireEvent.click(screen.getByRole("button", { name: "Yes" }));

  await waitFor(() => expect(leave).toHaveBeenCalledWith("Signed out on this device."));
  expect(useAuthStore.getState().role).toBeNull();
  expect(localStorage.getItem("token")).toBeNull();
});

it("sends one server sign-out when Yes is clicked twice", async () => {
  let finish: (value: unknown) => void = () => {};
  serverSignOut.mockReturnValueOnce(new Promise((resolve) => { finish = resolve; }) as never);
  await signOut();
  fireEvent.click(screen.getByRole("button", { name: "Yes" }));
  // While the request runs the button reads "Working…" and is disabled.
  const busy = await screen.findByRole("button", { name: "Working…" });
  expect((busy as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(busy);

  finish({ success: true, message: "", sessions_ended: true });
  await waitFor(() => expect(leave).toHaveBeenCalledTimes(1));
  expect(serverSignOut).toHaveBeenCalledTimes(1);
});

it("keeps a company sign-out on this device only, as before", async () => {
  useAuthStore.setState({ role: "admin" });
  getProfile.mockResolvedValue({ data: { ...PROFILE, role: "admin", admin_name: "Owner One" } } as never);
  const dialog = await signOut();
  expect(dialog.textContent).not.toContain("every device");

  fireEvent.click(screen.getByRole("button", { name: "Yes" }));

  await waitFor(() => expect(navigate).toHaveBeenCalledWith("/"));
  expect(serverSignOut).not.toHaveBeenCalled();
  expect(leave).not.toHaveBeenCalled();
  expect(useAuthStore.getState().role).toBeNull();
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

// ── SA-08: the platform password rule in the profile drawer ─────────────────

const asSuperAdmin = () => {
  useAuthStore.setState({ role: "superAdmin" });
  getProfile.mockResolvedValue({ data: { ...PROFILE, role: "superAdmin", country: "India" } } as never);
};
const PLATFORM_ROLES = [
  ["an Administrator", () => {}],
  ["a Super Admin", asSuperAdmin],
] as const;

it.each(PLATFORM_ROLES)("lists the password requirements for %s and ticks them off while typing", async (_who, setUp) => {
  setUp();
  await openEditForm();
  fireEvent.click(screen.getByRole("button", { name: "Change Password" }));
  const list = screen.getByRole("list", { name: "Password requirements" });
  expect(list.textContent).toContain("12 to 128 characters");
  expect(list.textContent).toContain("Not a common password or one character repeated");
  expect(list.querySelectorAll("li")).toHaveLength(7);
  expect(list.textContent).not.toContain("(done)");

  type("New Password", "Zebra-Lamp-4");
  expect(list.textContent).not.toContain("(not yet)");
  expect(screen.getByPlaceholderText("New Password").getAttribute("aria-invalid")).toBeNull();
});

it.each(PLATFORM_ROLES.flatMap(([who, setUp]) => [
  [who, "zebra-lamp-42", "Password must include an uppercase letter", setUp],
  [who, "ZebraLamp4242", "Password must include a special character", setUp],
  [who, "Password@123", "Password is too common; choose a less predictable one", setUp],
  [who, "aaaaaaaaaaaa", "Password cannot be one character repeated", setUp],
  [who, " Zebra-Lamp-42", "Password cannot start or end with a space", setUp],
  [who, "Aa1!".repeat(32) + "B", "Password must be at most 128 characters", setUp],
] as const))("refuses a weak password for %s before sending anything (%s)", async (_who, password, message, setUp) => {
  setUp();
  await openEditForm();
  fillPassword("Old-password-123", password);

  // Shown under the field while typing, and the save sends nothing.
  expect(screen.getByText(message)).toBeTruthy();
  expect(screen.getByPlaceholderText("New Password").getAttribute("aria-invalid")).toBe("true");
  save();
  expect((await screen.findByRole("alert")).textContent).toContain(message);
  expect(calls).toEqual([]);
  expect(navigate).not.toHaveBeenCalled();
});

it.each(PLATFORM_ROLES)("accepts a 128-character password for %s", async (_who, setUp) => {
  setUp();
  await openEditForm();
  const long = "Aa1!".repeat(32);
  fillPassword("Old-password-123", long);
  save();

  await waitFor(() => expect(calls).toEqual(["profile", "password"]));
  expect(changePassword.mock.calls[0][0]).toMatchObject({ new_password: long, confirm_password: long });
});

it("does not trim a password: the value with its spaces is refused, not cleaned and sent", async () => {
  await openEditForm();
  fillPassword("Old-password-123", "Zebra-Lamp-42 ");
  save();
  expect((await screen.findByRole("alert")).textContent).toContain("Password cannot start or end with a space");
  expect(changePassword).not.toHaveBeenCalled();
});

it("shows a password the server refuses under the password field and stays signed in", async () => {
  const message = "Password is too common; choose a less predictable one";
  changePassword.mockImplementationOnce(async () => {
    calls.push("password");
    throw apiError(422, [{ loc: ["body", "new_password"], msg: message, type: "password_policy" }]);
  });
  await openEditForm();
  fillPassword("Old-password-123", NEW_PASSWORD);
  save();

  expect((await screen.findByRole("alert")).textContent).toContain(
    `Profile saved, but the password was not changed: ${message}`,
  );
  expect(screen.getByText(message)).toBeTruthy(); // under the field, without "new_password:"
  expect(navigate).not.toHaveBeenCalled();
  expect(useAuthStore.getState().role).toBe("administrator");
});

it.each(PLATFORM_ROLES)("replaces a refused password's message as soon as the password is edited, for %s", async (_who, setUp) => {
  setUp();
  await openEditForm();
  fillPassword("Old-password-123", "Password@123");
  save();
  await screen.findByRole("alert");
  const underField = () => document.getElementById("platform-password-error")?.textContent ?? null;
  expect(underField()).toBe("Password is too common; choose a less predictable one");

  // The message under the field follows the password now typed, not the refused one.
  type("New Password", "zebra-lamp-42");
  expect(underField()).toBe("Password must include an uppercase letter");
  type("New Password", "Zebra-Lamp-42");
  expect(underField()).toBeNull();
  expect(screen.getByPlaceholderText("New Password").getAttribute("aria-invalid")).toBeNull();
});
