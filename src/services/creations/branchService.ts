import api from "../../api/api";

// CREATE BRANCH
export const createBranch = async (data: any) => {
  const response = await api.post("/branch", data);

  return response.data;
};

// GET ALL BRANCHES
export const getAllBranches = async () => {
  const response = await api.get("/branch");

  return response.data;
};

export const getWarehouses = () => api.get("/warehouses");
export const createWarehouse = (data: { name: string; code: string; type?: string | null; address?: string | null; description?: string | null }) => api.post("/warehouses", data);
export const updateWarehouse = (id: number, data: { name: string; code: string; type?: string | null; address?: string | null; description?: string | null }) => api.put(`/warehouses/${id}`, data);
export const setTenantDefaultWarehouse = (id: number) => api.put(`/warehouses/${id}/default`);
export const setWarehouseStatus = (id: number, status: "Active" | "Inactive") =>
  api.put(`/warehouses/${id}/status/${status}`);

export const getBranchWarehouseAssignments = (branchId: number) =>
  api.get(`/warehouses/branches/${branchId}/assignments`);

export const saveBranchWarehouseAssignments = (
  branchId: number,
  warehouseIds: number[],
  defaultWarehouseId: number | null,
) => api.put(`/warehouses/branches/${branchId}/assignments`, {
  warehouse_ids: warehouseIds,
  default_warehouse_id: defaultWarehouseId,
});

// GET BRANCH BY ID
export const getBranchById = async (id: number) => {
  const response = await api.get(`/branch/${id}`);

  return response.data;
};

// UPDATE BRANCH
export const updateBranch = async (id: number, data: any) => {
  const response = await api.put(`/branch/${id}`, data);

  return response.data;
};

// DELETE BRANCH
