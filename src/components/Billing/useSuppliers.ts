import { useCallback, useEffect, useState } from "react";
import { getAllSuppliers } from "../../services/creations/supplierService";

export type SupplierOption = {
  id: number;
  name: string;
  phone: string;
};

export function useSuppliers() {
  const [suppliers, setSuppliers] = useState<SupplierOption[]>([]);

  const loadSuppliers = useCallback(() => {
    getAllSuppliers()
      .then((res) => {
        const raw = res?.data?.data ?? res?.data ?? [];
        setSuppliers(
          raw.map((s: any) => ({
            id: s.id,
            name: s.name ?? s.ledger_name ?? s.supplier_name ?? `Supplier #${s.id}`,
            phone: s.phone ?? s.mobile ?? s.phone_number ?? "",
          })),
        );
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadSuppliers();
  }, [loadSuppliers]);

  return { suppliers, reloadSuppliers: loadSuppliers };
}
