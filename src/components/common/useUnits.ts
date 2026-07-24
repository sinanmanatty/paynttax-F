import { useEffect, useState } from "react";
import { getUnits } from "../../services/creations/unitService";

export interface Unit {
  id: number;
  name: string;
  symbol?: string;
  short_name?: string;
}

export function useUnits() {
  const [units, setUnits] = useState<Unit[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    getUnits()
      .then((res) => {
        const data: Unit[] = res?.data?.data ?? res?.data ?? [];
        setUnits(
          [...data].sort((a, b) =>
            (a.name || "").localeCompare(b.name || "", undefined, {
              sensitivity: "base",
            }),
          ),
        );
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  // Returns the display label for a unit (symbol preferred, fallback to name)
  const getUnitLabel = (unit: Unit) =>
    unit.symbol || unit.short_name || unit.name;

  return { units, loading, getUnitLabel };
}
