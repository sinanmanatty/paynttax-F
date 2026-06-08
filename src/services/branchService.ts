import api from "../api/api";

// CREATE BRANCH
export const createBranch = async (data: any) => {
    const response = await api.post(
        "/branch",
        data
    );

    return response.data;
};

// GET ALL BRANCHES
export const getAllBranches = async () => {
    const response = await api.get(
        "/branch"
    );

    return response.data;
};

// GET BRANCH BY ID
export const getBranchById = async (
    id: number
) => {
    const response = await api.get(
        `/branch/${id}`
    );

    return response.data;
};

// UPDATE BRANCH
export const updateBranch = async (
    id: number,
    data: any
) => {
    const response = await api.put(
        `/branch/${id}`,
        data
    );

    return response.data;
};

// DELETE BRANCH
export const deleteBranch = async (
    id: number
) => {
    const response = await api.delete(
        `/branch/${id}`
    );

    return response.data;
};
