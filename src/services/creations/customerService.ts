import api from "../../api/api";
import type { AxiosResponse } from "axios";

// CREATE
export const createCustomer = async (data: any) => {
  const response = await api.post("/customer", data);
  return response.data;
};

// GET ALL
export const getAllCustomers = async (params?: { direct_only?: boolean }) => {
  const response = await api.get("/customer", { params });
  return response.data;
};

// Share only concurrent reads. Never retain a completed financial balance:
// a later selection must request the current posted ledger value again.
const customerDetailRequests = new Map<string, Promise<AxiosResponse["data"]>>();

// GET ONE
export const getCustomerById = (id: number) => {
  // Include auth identity so a sign-out/sign-in cannot share an in-flight read.
  const key = `${localStorage.getItem("token") ?? ""}:${id}`;
  const existing = customerDetailRequests.get(key);
  if (existing) return existing;
  const request = api.get(`/customer/${id}`).then((response) => response.data);
  customerDetailRequests.set(key, request);
  void request.finally(() => {
    if (customerDetailRequests.get(key) === request) customerDetailRequests.delete(key);
  }).catch(() => {});
  return request;
};

// UPDATE
export const updateCustomer = async (id: number, data: any) => {
  const response = await api.put(`/customer/${id}`, data);
  return response.data;
};

// SUMMARY
export const getCustomerSummary = async () => {
  const response = await api.get("/customer/summary");
  return response.data;
};

// LIVE TAX-NUMBER CHECK (VIES, EU only). Advisory; persists the result on the saved customer.
export const verifyCustomerTaxId = async (id: number) => {
  const response = await api.post(`/customer/${id}/verify-tax-id`);
  return response.data;
};
