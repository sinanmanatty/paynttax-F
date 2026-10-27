import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../services/creations/supplierService", () => ({ getSupplierById: vi.fn() }));
vi.mock("../services/creations/customerService", () => ({ getCustomerById: vi.fn() }));

import {
  fetchPartyIdentity,
  PARTY_LOOKUP_TIMEOUT_MS,
  mergePartyIdentity,
  partyIdentityFromMaster,
  withPartyIdentity,
  type PartyFetcher,
} from "./printPartyIdentity";

const full = {
  address: "12 Park Rd",
  state: "Kerala",
  zipcode: "682001",
  phone: "0484 111",
  trn: "32ABCDE1234F1Z5",
};

const fetchers = (customer: PartyFetcher, supplier: PartyFetcher) => ({ customer, supplier });

describe("partyIdentityFromMaster", () => {
  it("reads address, phone and tax id from a complete master", () => {
    expect(partyIdentityFromMaster(full)).toEqual({
      address: "12 Park Rd, Kerala, 682001",
      phone: "0484 111",
      taxId: "32ABCDE1234F1Z5",
    });
  });

  it("does not repeat a state or PIN the address already contains", () => {
    expect(
      partyIdentityFromMaster({
        address: "Near Bus Stand Payyannur Kannur, Kerala, 670307",
        state: "Kerala",
        zipcode: "670307",
      }).address,
    ).toBe("Near Bus Stand Payyannur Kannur, Kerala, 670307");
    expect(
      partyIdentityFromMaster({ address: "9 Dock Rd", state: "kerala" }).address,
    ).toBe("9 Dock Rd, kerala");
  });

  it("leaves missing fields empty and never invents values", () => {
    expect(partyIdentityFromMaster({ address: "  ", trn: null })).toEqual({
      address: "",
      phone: "",
      taxId: "",
    });
    expect(partyIdentityFromMaster(undefined)).toEqual({ address: "", phone: "", taxId: "" });
  });

  it("falls back to mobile / phone_number when phone is empty", () => {
    expect(partyIdentityFromMaster({ mobile: "999" }).phone).toBe("999");
    expect(partyIdentityFromMaster({ phone_number: "888" }).phone).toBe("888");
  });
});

describe("mergePartyIdentity", () => {
  const identity = { address: "Master Addr", phone: "111", taxId: "MASTERTAX" };

  it("fills only empty slots; persisted values win", () => {
    const merged = mergePartyIdentity(
      { customerAddress: "", customerPhone: "999", customerTaxId: "SAVEDTAX" },
      identity,
    );
    expect(merged).toEqual({
      customerAddress: "Master Addr",
      customerPhone: "999",
      customerTaxId: "SAVEDTAX",
    });
  });

  it("returns the same reference when nothing changes", () => {
    const snap = { customerAddress: "A", customerPhone: "P", customerTaxId: "T" };
    expect(mergePartyIdentity(snap, identity)).toBe(snap);
    expect(mergePartyIdentity(snap, undefined)).toBe(snap);
  });

  it("customer without address or tax id stays blank when the master has none", () => {
    const snap = { customerAddress: "", customerPhone: "", customerTaxId: "" };
    expect(mergePartyIdentity(snap, { address: "", phone: "", taxId: "" })).toBe(snap);
  });
});

describe("fetchPartyIdentity", () => {
  it("looks customers and suppliers up through their own endpoint", async () => {
    const customer = vi.fn(async () => ({ trn: "CUSTTAX" }));
    const supplier = vi.fn(async () => ({ trn: "SUPPTAX" }));
    expect((await fetchPartyIdentity("customer", 4, fetchers(customer, supplier)))?.taxId).toBe("CUSTTAX");
    expect((await fetchPartyIdentity("supplier", 9, fetchers(customer, supplier)))?.taxId).toBe("SUPPTAX");
    expect(customer).toHaveBeenCalledWith(4);
    expect(supplier).toHaveBeenCalledWith(9);
  });

  it("never throws: another tenant's party (404) or a network error prints with what the document has", async () => {
    const denied = vi.fn(async () => {
      throw Object.assign(new Error("Supplier Not Found"), { response: { status: 404 } });
    });
    const ok = vi.fn();
    expect(await fetchPartyIdentity("supplier", 77, fetchers(ok, denied))).toBeUndefined();
    const snap = { customerAddress: "", customerPhone: "1", customerTaxId: "" };
    expect(await withPartyIdentity(snap, "supplier", 77, fetchers(ok, denied))).toBe(snap);
  });

  it("does not look anything up without a real party id (cash sale / cash purchase)", async () => {
    const f = vi.fn();
    for (const id of [null, undefined, 0, Number.NaN]) {
      expect(await fetchPartyIdentity("customer", id as any, fetchers(f, f))).toBeUndefined();
    }
    expect(f).not.toHaveBeenCalled();
  });
});

describe("buyer/supplier tax-id separation", () => {
  it("party tax id lands in customerTaxId and never touches the company trn", async () => {
    const snapshot = { trn: "COMPANYGST", customerAddress: "", customerPhone: "", customerTaxId: "" };
    const merged = await withPartyIdentity(
      snapshot,
      "supplier",
      5,
      fetchers(vi.fn(), vi.fn(async () => full)),
    );
    expect(merged.customerTaxId).toBe("32ABCDE1234F1Z5");
    expect(merged.trn).toBe("COMPANYGST");
  });
});

describe("lookup is awaited, but never blocks printing", () => {
  afterEach(() => vi.useRealTimers());

  it("resolves with the master identity before the snapshot is returned", async () => {
    let release!: (v: unknown) => void;
    const pending = new Promise((r) => (release = r));
    const supplier: PartyFetcher = () => pending;
    const done = vi.fn();
    const p = withPartyIdentity(
      { customerAddress: "", customerPhone: "", customerTaxId: "" },
      "supplier",
      5,
      fetchers(vi.fn(), supplier),
    ).then(done);
    await Promise.resolve();
    expect(done).not.toHaveBeenCalled(); // snapshot waits for the lookup
    release({ address: "Dock Rd", trn: "SUPPTAX" });
    await p;
    expect(done.mock.calls[0][0]).toMatchObject({
      customerAddress: "Dock Rd",
      customerTaxId: "SUPPTAX",
    });
  });

  it("a hung lookup times out and the saved snapshot is returned unchanged", async () => {
    vi.useFakeTimers();
    const hung: PartyFetcher = () => new Promise(() => {});
    const snap = { customerAddress: "", customerPhone: "123", customerTaxId: "SAVED" };
    const p = withPartyIdentity(snap, "customer", 4, fetchers(hung, vi.fn()));
    await vi.advanceTimersByTimeAsync(PARTY_LOOKUP_TIMEOUT_MS + 1);
    expect(await p).toBe(snap);
  });
});
