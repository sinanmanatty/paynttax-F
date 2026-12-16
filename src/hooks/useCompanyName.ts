import { useEffect, useState } from "react";
import { fetchCompanyProfile } from "../utils/printCompanyProfile";

/** The company's own name (Settings > Profile), "" until it loads. Kitchen tickets and delivery slips print it as their header. */
export function useCompanyName(): string {
  const [name, setName] = useState("");
  useEffect(() => {
    let cancelled = false;
    fetchCompanyProfile()
      .then((p) => {
        if (!cancelled) setName(p.companyName || "");
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);
  return name;
}

/** A header typed in Print Settings wins; otherwise the company name. */
export function withCompanyName<T extends { company_name: string }>(cfg: T, companyName: string): T {
  return cfg.company_name ? cfg : { ...cfg, company_name: companyName };
}
