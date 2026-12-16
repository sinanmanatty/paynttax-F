import { describe, expect, it } from "vitest";
import { withCompanyName } from "./useCompanyName";

describe("withCompanyName", () => {
  it("uses the company name when no header is typed in Print Settings", () => {
    expect(withCompanyName({ company_name: "" }, "Spice Hub").company_name).toBe("Spice Hub");
  });
  it("a typed header wins", () => {
    expect(withCompanyName({ company_name: "My Cafe" }, "Spice Hub").company_name).toBe("My Cafe");
  });
});
