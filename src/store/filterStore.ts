import { create } from "zustand";

type FilterStore = {
  filteredData: any[];

  setFilteredData: (data: any[]) => void;

  applyFilter: (
    data: any[],
    filters: any
  ) => void;

  resetFilter: (data: any[]) => void;
};

export const useFilterStore =
  create<FilterStore>((set) => ({
    filteredData: [],

    setFilteredData: (data) =>
      set({ filteredData: data }),

    resetFilter: (data) =>
      set({ filteredData: data }),

    applyFilter: (data, filters) => {
      if (!filters) {
        set({ filteredData: data });
        return;
      }

      let result = [...data];

      if (filters.type && filters.value) {
        result = result.filter((item: any) =>
          item[filters.type]
            ?.toString()
            .toLowerCase()
            .includes(
              filters.value.toLowerCase()
            )
        );
      }

      set({ filteredData: result });
    },
  }));