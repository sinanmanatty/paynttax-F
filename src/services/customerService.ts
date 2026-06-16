import api from "../api/api";

// CREATE
export const createCustomer = async (data: any) => {
    const response = await api.post(
        "/customer",
        data
    );

    return response.data;
};

// GET ALL
export const getAllCustomers = async () => {
    const response = await api.get(
        "/customer"
    );

    return response.data;
};

// GET ONE
export const getCustomerById = async (id: number) => {
    const response = await api.get(
        `/customer/${id}`
    );

    return response.data;
};

// UPDATE
export const updateCustomer = async (
    id: number,
    data: any
) => {
    const response = await api.put(
        `/customer/${id}`,
        data
    );

    return response.data;
};

// DELETE
export const deleteCustomer = async (
    id: number
) => {
    const response = await api.delete(
        `/customer/${id}`
    );

    return response.data;
};

// SUMMARY
export const getCustomerSummary = async () => {
    const response = await api.get(
        "/customer/summary"
    );

    return response.data;
};