import { beforeEach, describe, expect, it, vi } from "vitest";

const get = vi.fn();
vi.mock("./api", () => ({ default: { get: (...args: unknown[]) => get(...args) } }));

import { sharedGet } from "./sharedGet";

const reply = (data: unknown) => ({ data, status: 200, statusText: "OK", headers: {}, config: {} });

describe("sharedGet", () => {
  beforeEach(() => get.mockReset());

  it("makes one request for identical GETs that start while it is in flight", async () => {
    let resolve!: (value: unknown) => void;
    get.mockReturnValueOnce(new Promise((r) => (resolve = r)));
    const first = sharedGet("/bank");
    const second = sharedGet("/bank");
    resolve(reply({ data: [{ id: 1 }] }));
    const [a, b] = await Promise.all([first, second]);
    expect(get).toHaveBeenCalledTimes(1);
    expect(a.data).toEqual({ data: [{ id: 1 }] });
    expect(b.data).toEqual({ data: [{ id: 1 }] });
  });

  it("gives each caller its own copy of the data", async () => {
    get.mockResolvedValueOnce(reply({ data: [{ id: 2 }, { id: 1 }] }));
    const [a, b] = await Promise.all([sharedGet("/product"), sharedGet("/product")]);
    a.data.data.sort((x: { id: number }, y: { id: number }) => x.id - y.id);
    a.data.data[0].id = 99;
    expect(b.data.data).toEqual([{ id: 2 }, { id: 1 }]);
  });

  it("keeps nothing after the reply: the next load asks again", async () => {
    get.mockResolvedValueOnce(reply({ n: 1 })).mockResolvedValueOnce(reply({ n: 2 }));
    expect((await sharedGet("/bank")).data).toEqual({ n: 1 });
    expect((await sharedGet("/bank")).data).toEqual({ n: 2 });
    expect(get).toHaveBeenCalledTimes(2);
  });

  it("a failed request fails every waiting caller and is not kept", async () => {
    get.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(reply({ ok: true }));
    const results = await Promise.allSettled([sharedGet("/bank"), sharedGet("/bank")]);
    expect(results.map((r) => r.status)).toEqual(["rejected", "rejected"]);
    expect((await sharedGet("/bank")).data).toEqual({ ok: true });
  });

  it("different URLs are separate requests", async () => {
    get.mockResolvedValue(reply({}));
    await Promise.all([sharedGet("/bank"), sharedGet("/product")]);
    expect(get).toHaveBeenCalledTimes(2);
  });
});
