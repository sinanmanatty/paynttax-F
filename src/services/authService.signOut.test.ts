// signOutEverywhere: the server-side sign-out of an Administrator or Super
// Admin (AUTH-09). POST /auth/logout ends every session of the account; a
// short timeout keeps a slow or unreachable server from holding sign-out up.
import { beforeEach, expect, it, vi } from "vitest";

vi.mock("../api/api", () => ({ default: { post: vi.fn() } }));

import api from "../api/api";
import { signOutEverywhere } from "./authService";

const post = vi.mocked(api.post);

beforeEach(() => {
  post.mockReset();
});

it("posts to /auth/logout with no body and a short timeout", async () => {
  post.mockResolvedValue({ data: { success: true, message: "Signed out on every device", sessions_ended: true } });

  expect(await signOutEverywhere()).toEqual({ success: true, message: "Signed out on every device", sessions_ended: true });
  expect(post).toHaveBeenCalledWith("/auth/logout", null, { timeout: 8000 });
});

it("passes a refusal on to the caller, which signs out locally anyway", async () => {
  post.mockRejectedValue({ response: { status: 401 } });

  await expect(signOutEverywhere()).rejects.toEqual({ response: { status: 401 } });
});
