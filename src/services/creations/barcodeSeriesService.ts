import api from "../../api/api";

export const getBarcodeSeries = async () => {
  const res = await api.get("/barcode-series");
  return res.data;
};

export const createBarcodeSeries = async (data: any) => {
  const res = await api.post("/barcode-series", data);
  return res.data;
};

export const updateBarcodeSeries = async (id: number, data: any) => {
  const res = await api.put(`/barcode-series/${id}`, data);
  return res.data;
};

export const deleteBarcodeSeries = async (id: number) => {
  const res = await api.delete(`/barcode-series/${id}`);
  return res.data;
};

export const generateBarcodeSeriesCode = async (id: number) => {
  const res = await api.post(`/barcode-series/${id}/generate`);
  return res.data;
};

// Non-mutating preview — does NOT advance the series counter. Use this
// wherever the code is only being shown to the user before they've
// committed to saving (e.g. the Product form's "Generate Barcode" button).
// The counter only actually advances once the product is created.
export const previewBarcodeSeriesCode = async (id: number) => {
  const res = await api.get(`/barcode-series/${id}/preview`);
  return res.data;
};
