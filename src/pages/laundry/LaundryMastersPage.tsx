// Laundry Masters: Garments, Services, Price List, Add-ons (spec v5 sections 7.4-7.7).
// No hard delete: masters are made inactive. Prices are entered by the shop (none are invented).
import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { laundryApi, type LaundryAny } from "../../services/laundry/laundryService";
import { LaundryAddonsTab, LaundryGarmentsTab, LaundryServicesTab } from "./LaundryMasterForms";
import LaundryPriceList from "./LaundryPriceList";
import { LaundryShell } from "./LaundryCommon";

type Tab = "garments" | "services" | "price-list" | "addons";

const PAGES: Record<Tab, { title: string; subtitle: string }> = {
  garments: { title: "Garments", subtitle: "Items customers bring in, their tags and the service usually done." },
  services: { title: "Services", subtitle: "What the shop does: priced per piece or per kg, with turnaround time." },
  "price-list": { title: "Price List", subtitle: "Rate for each garment and service." },
  addons: { title: "Add-ons", subtitle: "Extras added on New Order, e.g. starch or hanger." },
};

export default function LaundryMastersPage() {
  const { tab = "garments" } = useParams();
  const [services, setServices] = useState<LaundryAny[]>([]);
  const reload = useCallback(() => { laundryApi.services().then((d: LaundryAny) => setServices(d || [])).catch(() => setServices([])); }, []);
  useEffect(reload, [reload]);
  const current = (tab as Tab) in PAGES ? (tab as Tab) : "garments";
  return (
    <LaundryShell page="laundry_masters" tabs="laundryMasters" title={PAGES[current].title} subtitle={PAGES[current].subtitle}>
      {current === "garments" ? <LaundryGarmentsTab services={services} /> : null}
      {current === "services" ? <LaundryServicesTab services={services} reload={reload} /> : null}
      {current === "price-list" ? <LaundryPriceList services={services} /> : null}
      {current === "addons" ? <LaundryAddonsTab /> : null}
    </LaundryShell>
  );
}
