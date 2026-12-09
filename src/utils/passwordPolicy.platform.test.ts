// SA-08: the platform password rule (Administrator and Super Admin), the same
// checks and messages as the backend's platform_password_error. Made-up values.
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { COMMON_PASSWORDS_SHA256, COMMON_PLATFORM_PASSWORDS } from "./commonPasswords";
import {
  PLATFORM_MAX_PASSWORD_LENGTH,
  PLATFORM_MIN_PASSWORD_LENGTH,
  TENANT_MIN_PASSWORD_LENGTH,
  passwordPolicyError,
  platformPasswordError,
  platformPasswordRequirements,
} from "./passwordPolicy";

const COMMON = "Password is too common; choose a less predictable one";
const EDGES = "Password cannot start or end with a space";

describe("platformPasswordError", () => {
  it.each([
    ["12 characters", "Zebra-Lamp-4"],
    ["mixed, with an inner space", "Tr0ub4dor&3 Horse!"],
    ["128 characters", "Aa1!".repeat(32)],
    ["non-ASCII letters", "Ünïcödé-Pass-2026"],
  ])("accepts %s", (_label, password) => {
    expect(platformPasswordError(password)).toBeNull();
  });

  it.each([
    ["11 characters", "Zebra-Lamp4", "Password must be at least 12 characters"],
    ["129 characters", "Aa1!".repeat(32) + "B", "Password must be at most 128 characters"],
    ["no uppercase", "zebra-lamp-42", "Password must include an uppercase letter"],
    ["no lowercase", "ZEBRA-LAMP-42", "Password must include a lowercase letter"],
    ["no number", "Zebra-Lamp-xy", "Password must include a number"],
    ["no special character", "ZebraLamp4242", "Password must include a special character"],
    ["a space is not special", "Zebra Lamp 42", "Password must include a special character"],
    ["several missing", "zebralampxyzq", "Password must include an uppercase letter, a number and a special character"],
    ["common", "Password@123", COMMON],
    ["common in any case", "PASSword@123", COMMON],
    ["one letter repeated", "aaaaaaaaaaaa", "Password cannot be one character repeated"],
    ["one symbol repeated", "############", "Password cannot be one character repeated"],
    ["a leading space", " Zebra-Lamp-42", EDGES],
    ["a trailing space", "Zebra-Lamp-42 ", EDGES],
    ["a trailing tab", "Zebra-Lamp-42\t", EDGES],
    ["empty", "", "Password is required"],
    ["only spaces", "            ", "Password is required"],
  ])("refuses %s", (_label, password, message) => {
    expect(platformPasswordError(password)).toBe(message);
  });

  it("refuses rather than trims, and counts characters, not UTF-16 units", () => {
    expect(platformPasswordError("  Zebra-Lamp-42  ")).toBe(EDGES);
    expect(platformPasswordError("Aé1!".repeat(32))).toBeNull(); // 128 characters
    // 11 characters but 12 UTF-16 units: still too short, as Python's len() says.
    expect(platformPasswordError("Zebra-Lamp😀")).toBe("Password must be at least 12 characters");
    expect(platformPasswordError(null)).toBe("Password is required");
    expect(platformPasswordError(123456789012)).toBe("Password is required");
  });

  it("uses the approved limits and leaves the company rule as it was", () => {
    expect([PLATFORM_MIN_PASSWORD_LENGTH, PLATFORM_MAX_PASSWORD_LENGTH]).toEqual([12, 128]);
    expect(passwordPolicyError("password", TENANT_MIN_PASSWORD_LENGTH)).toBeNull();
    expect(passwordPolicyError("a".repeat(12), PLATFORM_MIN_PASSWORD_LENGTH)).toBeNull();
  });
});

describe("the common-password list", () => {
  it("is the same list as the backend's (same SHA-256)", () => {
    const sorted = [...COMMON_PLATFORM_PASSWORDS].sort().join("\n");
    expect(createHash("sha256").update(sorted).digest("hex")).toBe(COMMON_PASSWORDS_SHA256);
  });

  it("holds lower-case entries of at least 12 characters", () => {
    expect(COMMON_PLATFORM_PASSWORDS.size).toBeGreaterThanOrEqual(50);
    for (const entry of COMMON_PLATFORM_PASSWORDS) {
      expect(entry).toBe(entry.toLowerCase());
      expect(Array.from(entry).length).toBeGreaterThanOrEqual(12);
    }
  });
});

describe("platformPasswordRequirements", () => {
  const met = (password: string) =>
    Object.fromEntries(platformPasswordRequirements(password).map((r) => [r.id, r.met]));

  it("lists every requirement, none met before anything is typed", () => {
    const requirements = platformPasswordRequirements("");
    expect(requirements.map((r) => r.label)).toEqual([
      "12 to 128 characters",
      "An uppercase letter",
      "A lowercase letter",
      "A number",
      "A special character, such as ! @ # -",
      "No space at the start or end",
      "Not a common password or one character repeated",
    ]);
    expect(requirements.every((r) => !r.met)).toBe(true);
  });

  it("marks each requirement as it is met", () => {
    expect(met("Zebra-Lamp-4")).toEqual({
      length: true, uppercase: true, lowercase: true, number: true, special: true, edges: true, common: true,
    });
    expect(met("zebra")).toMatchObject({ length: false, uppercase: false, lowercase: true, number: false });
    expect(met(" Zebra-Lamp-4")).toMatchObject({ edges: false });
    expect(met("Password@123")).toMatchObject({ common: false });
    expect(met("aaaaaaaaaaaa")).toMatchObject({ common: false });
  });
});
