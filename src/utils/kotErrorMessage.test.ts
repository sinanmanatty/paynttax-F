import { describe, expect, it } from "vitest";
import { kotErrorMessage } from "./kotErrorMessage";

const err = (status: number, data: unknown) => ({ response: { status, data } });

describe("kotErrorMessage", () => {
  it("shows expected 400 validation text", () => {
    expect(kotErrorMessage(err(400, { detail: "Kitchen assignment missing for Burger" })))
      .toBe("Kitchen assignment missing for Burger");
  });
  it("shows expected 409 conflict text", () => {
    expect(kotErrorMessage(err(409, { detail: "Table is occupied" }))).toBe("Table is occupied");
  });
  it("joins 422 validation arrays", () => {
    expect(kotErrorMessage(err(422, { detail: [{ msg: "qty must be > 0" }, { msg: "rate required" }] })))
      .toBe("qty must be > 0; rate required");
  });
  it("5xx and network errors use the generic text", () => {
    expect(kotErrorMessage(err(500, { detail: "Kitchen assignment missing for X" }))).toBe("Failed to send to KOT");
    expect(kotErrorMessage(new Error("Network Error"))).toBe("Failed to send to KOT");
  });
  it("never leaks database or traceback text, even on 400", () => {
    for (const d of [
      "(psycopg2.errors.UniqueViolation) duplicate key value violates unique constraint",
      "Traceback (most recent call last): File \"/app/x.py\", line 3",
      "sqlalchemy.exc.IntegrityError: INSERT INTO kots",
      "x".repeat(500),
    ]) expect(kotErrorMessage(err(400, { detail: d }))).toBe("Failed to send to KOT");
  });
  it("non-string detail falls back", () => {
    expect(kotErrorMessage(err(400, { detail: { a: 1 } }))).toBe("Failed to send to KOT");
  });
});
