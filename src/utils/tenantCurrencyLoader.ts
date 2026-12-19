import { useEffect, useState } from "react";
import { getMyProfile } from "../services/profileService";
import { useAuthStore } from "../store/authStore";
import { currencyCode, storeCurrency } from "./currency";

/** Loads the logged-in company's currency and returns it ("" while unknown). */
export function useTenantCurrency(): string {
  const userId = useAuthStore((state) => state.userId);
  const [, setLoaded] = useState("");

  useEffect(() => {
    if (!localStorage.getItem("token")) return;
    let active = true;
    getMyProfile()
      .then((res) => {
        const code = String(res.data?.currency_symbol || "");
        if (!code || !active) return;
        storeCurrency(code);
        setLoaded(`${userId}:${code}`);
      })
      .catch(() => {
        // Keep the cached value; the next login or reload retries.
      });
    return () => {
      active = false;
    };
  }, [userId]);

  return currencyCode();
}
