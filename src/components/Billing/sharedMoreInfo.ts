import { useEffect } from "react";

const STORAGE_KEY = "paynttax:shared-more-info";

const sharedMoreInfoKeys = new Set([
  "credit_period",
  "sales_ledger",
  "purchase_ledger",
  "pricelist",
]);

export type SharedMoreInfoState = Record<string, any>;

function readSharedMoreInfo(): SharedMoreInfoState {
  if (typeof window === "undefined") return {};

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeSharedMoreInfo(next: SharedMoreInfoState) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  window.dispatchEvent(new CustomEvent("paynttax:shared-more-info", { detail: next }));
}

export function getSharedMoreInfo() {
  return readSharedMoreInfo();
}

export function updateSharedMoreInfo(key: string, value: any) {
  if (!sharedMoreInfoKeys.has(key)) return;

  const next = { ...readSharedMoreInfo() };
  const keysToUpdate = [key];

  if (value === undefined || value === null || value === "") {
    keysToUpdate.forEach((item) => delete next[item]);
  } else {
    keysToUpdate.forEach((item) => { next[item] = value; });
  }
  writeSharedMoreInfo(next);
}

export function updateFormStateWithSharedMoreInfo(
  setFormState: React.Dispatch<React.SetStateAction<Record<string, any>>>,
  key: string,
  value: any,
) {
  updateSharedMoreInfo(key, value);
  setFormState((prev) => ({ ...prev, [key]: value }));
}

export function useSharedMoreInfoDefaults(
  setFormState: React.Dispatch<React.SetStateAction<Record<string, any>>>,
) {
  useEffect(() => {
    const getAllowedDefaults = () =>
      Object.fromEntries(
        Object.entries(readSharedMoreInfo()).filter(([key]) =>
          sharedMoreInfoKeys.has(key),
        ),
      );

    setFormState((prev) => ({ ...getAllowedDefaults(), ...prev }));

    const handleUpdate = (event: Event) => {
      const detail =
        event instanceof StorageEvent
          ? getAllowedDefaults()
          : (event as CustomEvent<SharedMoreInfoState>).detail;
      const allowedDetail = Object.fromEntries(
        Object.entries(detail ?? {}).filter(([key]) => sharedMoreInfoKeys.has(key)),
      );
      setFormState((prev) => ({ ...prev, ...allowedDetail }));
    };

    window.addEventListener("paynttax:shared-more-info", handleUpdate);
    window.addEventListener("storage", handleUpdate);

    return () => {
      window.removeEventListener("paynttax:shared-more-info", handleUpdate);
      window.removeEventListener("storage", handleUpdate);
    };
  }, [setFormState]);
}
