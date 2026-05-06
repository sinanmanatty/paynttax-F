import { useState } from "react";

export type FilterType<T> = {
  type?: keyof T;
  value?: string;
  fromDate?: string;
  toDate?: string;
};

export function useTableFilter<T extends Record<string, any>>(initialData: T[]) {
  const [filteredData, setFilteredData] = useState<T[]>(initialData);

  const applyFilter = (filters?: FilterType<T>) => {
    if (!filters) {
      setFilteredData(initialData);
      return;
    }

    let result = [...initialData];

    // 🔍 TEXT FILTER
    if (filters.type && filters.value) {
      result = result.filter((item) =>
        item[filters.type!]
          ?.toString()
          .toLowerCase()
          .includes(filters.value!.toLowerCase())
      );
    }

    // 📅 DATE FILTER
    if (filters.fromDate) {
      result = result.filter(
        (item: any) =>
          new Date(item.purchaseDate) >= new Date(filters.fromDate!)
      );
    }

    if (filters.toDate) {
      result = result.filter(
        (item: any) =>
          new Date(item.purchaseDate) <= new Date(filters.toDate!)
      );
    }

    setFilteredData(result);
  };

  return { filteredData, applyFilter, setFilteredData };
}