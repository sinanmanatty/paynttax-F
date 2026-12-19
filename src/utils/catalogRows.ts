// Response-shape helpers shared by the retail and restaurant POS screens.

/** Pulls the row list out of the usual API envelope shapes ({data:{data:[]}}, {data:{items}} ...). */
export const extractRows = (response: any) => {
  const data = response?.data?.data ?? response?.data ?? [];

  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(data?.rows)) return data.rows;
  if (Array.isArray(data?.data)) return data.data;

  return [];
};

export const getCategoryName = (category: any) =>
  category?.name ??
  category?.category_name ??
  category?.label ??
  category?.title ??
  "";

export const getCategoryId = (value: any) =>
  value?.category_id ?? value?.categoryId ?? value?.category?.id ?? null;
