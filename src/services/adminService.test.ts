import { beforeEach, describe, expect, it, vi } from "vitest";
import api from "../api/api";
import { createAdmin } from "./adminService";

vi.mock("../api/api", () => ({ default: { post: vi.fn() } }));

describe("company creation API contract", () => {
  beforeEach(() => vi.clearAllMocks());

  it("passes through the created company identifier for existing callers", async () => {
    const result = { success: true, message: "Admin Created Successfully", data: {
      id: 42, company_name: "Example Company", admin_name: "Owner", status: "Requested",
    } };
    vi.mocked(api.post).mockResolvedValue({ data: result });
    const payload = { company_name: "Example Company", password: "private-input" };
    const response = await createAdmin(payload);
    expect(api.post).toHaveBeenCalledWith("/admin", payload);
    expect(response).toEqual(result);
    expect(response.data.id).toBe(42);
    expect(response.data).not.toHaveProperty("password");
  });

  it("propagates safe validation errors without treating them as success", async () => {
    vi.mocked(api.post).mockRejectedValue({ response: { status: 422, data: {
      detail: [{ loc: ["body", "password"], msg: "Invalid password", type: "value_error" }],
    } } });
    await expect(createAdmin({ password: "private-input" })).rejects.toMatchObject({
      response: { status: 422, data: { detail: [{ msg: "Invalid password" }] } },
    });
  });
});
