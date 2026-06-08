import { useEffect, useState } from "react";

export type FilterType<T> = {

  type?: keyof T;

  value?: string;

  fromDate?: string;

  toDate?: string;

  dateKey?: keyof T;
};


export function useTableFilter<
  T extends Record<string, any>
>(
  initialData: T[]
) {

  const [filteredData,
    setFilteredData] =
    useState<T[]>(initialData);


  // =========================================
  // IMPORTANT FIX
  // AUTO UPDATE WHEN API DATA CHANGES
  // =========================================

  useEffect(() => {

    setFilteredData(initialData);

  }, [initialData]);


  const applyFilter = (
    filters?: FilterType<T>
  ) => {

    // RESET
    if (!filters) {

      setFilteredData(initialData);

      return;
    }

    let result = [...initialData];


    // =========================================
    // TEXT FILTER
    // =========================================

    if (

      filters.type &&

      filters.value
    ) {

      result = result.filter(
        (item) =>

          item[filters.type!]
            ?.toString()
            .toLowerCase()
            .includes(
              filters.value!
                .toLowerCase()
            )
      );
    }


    // =========================================
    // DATE FILTER
    // =========================================

    if (

      filters.dateKey &&

      (
        filters.fromDate ||

        filters.toDate
      )
    ) {

      result = result.filter(
        (item) => {

          const rawDate =

            item[
            filters.dateKey!
            ]?.toString();

          if (!rawDate)
            return false;


          // REMOVE TIME PART
          const cleanDate =
            rawDate.split(" - ")[0];

          const itemDate =
            new Date(cleanDate);


          // FROM DATE
          if (

            filters.fromDate &&

            itemDate <

            new Date(
              filters.fromDate
            )
          ) {

            return false;
          }


          // TO DATE
          if (filters.toDate) {

            const toDate =

              new Date(
                filters.toDate
              );

            toDate.setHours(

              23,

              59,

              59,

              999
            );

            if (
              itemDate > toDate
            ) {

              return false;
            }
          }

          return true;
        }
      );
    }


    setFilteredData(result);
  };


  return {

    filteredData,

    applyFilter,

    setFilteredData,
  };
}