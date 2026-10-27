// Customer / supplier identity for printed documents.
//
// Sources, in order of authority:
//  1. The saved document itself (its persisted `phone` / `trn_no`), already
//     placed on the snapshot by the builder. These are NEVER overridden.
//  2. The party master (GET /customer/{id}, GET /supplier/{id}). Both
//     endpoints are tenant-scoped server-side (admin_id filter, 404 for any
//     other tenant's id), so a foreign party can never be returned.
//
// LIMITATION: documents do not snapshot the party address (and purchase
// documents do not snapshot the supplier GSTIN/TRN). Those two fields come
// from the party's CURRENT master record, which may differ from the record at
// posting time. The helper only ever fills fields that are empty.
import { getCustomerById } from "../services/creations/customerService";
import { getSupplierById } from "../services/creations/supplierService";

export type PartyKind = "customer" | "supplier";

export type PartyIdentity = {
  address: string;
  phone: string;
  taxId: string;
};

const clean = (value: unknown): string =>
  typeof value === "string" ? value.trim() : "";

/** Normalises a customer/supplier master row. Missing fields stay "". */
export function partyIdentityFromMaster(master: unknown): PartyIdentity {
  const row = (master && typeof master === "object" ? master : {}) as Record<
    string,
    unknown
  >;
  // Master addresses are free text and often already end with the state / PIN;
  // append those only when the address does not already contain them.
  const street = clean(row.address);
  const address = [
    street,
    ...[clean(row.state), clean(row.zipcode)].filter(
      (part) => part && !street.toLowerCase().includes(part.toLowerCase()),
    ),
  ]
    .filter(Boolean)
    .join(", ");
  return {
    address,
    phone: clean(row.phone) || clean(row.mobile) || clean(row.phone_number),
    taxId: clean(row.trn),
  };
}

export type PartyFetcher = (id: number) => Promise<unknown>;

const defaultFetchers: Record<PartyKind, PartyFetcher> = {
  customer: async (id) => (await getCustomerById(id))?.data,
  supplier: async (id) => (await getSupplierById(id))?.data?.data,
};

/** Upper bound on the master lookup. Print waits for the lookup so the
 *  snapshot is complete, but a hung request must never block printing: on
 *  timeout the document prints with the identity it already has. */
export const PARTY_LOOKUP_TIMEOUT_MS = 5000;

/** Reads the party master. Never throws: an unreadable / missing / foreign /
 *  slow party yields undefined and the document prints with what it already has. */
export async function fetchPartyIdentity(
  kind: PartyKind,
  id: number | null | undefined,
  fetchers: Record<PartyKind, PartyFetcher> = defaultFetchers,
): Promise<PartyIdentity | undefined> {
  if (!id || !Number.isFinite(Number(id))) return undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const master = await Promise.race([
      fetchers[kind](Number(id)),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error("party lookup timed out")),
          PARTY_LOOKUP_TIMEOUT_MS,
        );
      }),
    ]);
    return partyIdentityFromMaster(master);
  } catch {
    return undefined;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

type PartySlots = {
  customerAddress?: string;
  customerPhone?: string;
  customerTaxId?: string;
};

/** Fills only EMPTY party slots from the master identity. Persisted values
 *  on the snapshot always win. Returns the same reference when unchanged. */
export function mergePartyIdentity<T extends PartySlots>(
  snapshot: T,
  identity: PartyIdentity | undefined,
): T {
  if (!identity) return snapshot;
  const next: PartySlots = {};
  if (!clean(snapshot.customerAddress) && identity.address) {
    next.customerAddress = identity.address;
  }
  if (!clean(snapshot.customerPhone) && identity.phone) {
    next.customerPhone = identity.phone;
  }
  if (!clean(snapshot.customerTaxId) && identity.taxId) {
    next.customerTaxId = identity.taxId;
  }
  return Object.keys(next).length ? { ...snapshot, ...next } : snapshot;
}

/** Snapshot + party-master identity in one step (async, never throws). */
export async function withPartyIdentity<T extends PartySlots>(
  snapshot: T,
  kind: PartyKind,
  id: number | null | undefined,
  fetchers?: Record<PartyKind, PartyFetcher>,
): Promise<T> {
  return mergePartyIdentity(snapshot, await fetchPartyIdentity(kind, id, fetchers));
}
