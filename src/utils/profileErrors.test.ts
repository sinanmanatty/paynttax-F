import { describe, expect, it } from "vitest";
import { profileErrorField } from "./profileErrors";

describe("profileErrorField", () => {
  it.each([
    ["Full name is required", "fullName"],
    ["Full name must be at most 120 characters", "fullName"],
    ["Username is required", "username"],
    ["This username is already in use", "username"],
    ["Email: enter a valid email address", "email"],
    ["Email is required", "email"],
    ["This email is already in use", "email"],
    ["Phone must be text", "phone"],
    ["Company address must be at most 300 characters", "companyAddress"],
    ["This username or email is already in use", null],
    ["Profile not found", null],
  ])("profile step: %s", (message, field) => {
    expect(profileErrorField(message, "profile")).toBe(field);
  });

  it.each([
    ["Current password is wrong", "currentPassword"],
    ["Current password required", "currentPassword"],
    ["Passwords do not match", "confirmPassword"],
    ["Password must be at least 12 characters", "password"],
    ["Password must be at most 72 bytes", "password"],
    ["New password required", "password"],
    ["Access denied", null],
  ])("password step: %s", (message, field) => {
    expect(profileErrorField(message, "password")).toBe(field);
  });
});
