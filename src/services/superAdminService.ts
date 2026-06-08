import api from "../api/api";


export const createSuperAdmin = async (
    data: any
) => {

    const response = await api.post(

        "/super_admin",

        data
    );

    return response.data;
};


export const getAllSuperAdmins = async () => {

    const response = await api.get(
        "/super_admin"
    );

    return response.data;
};


export const getSuperAdminById = async (
    id: number
) => {

    const response = await api.get(
        `/super_admin/${id}`
    );

    return response.data;
};


export const updateSuperAdmin = async (
    id: number,
    data: any
) => {

    const response = await api.put(

        `/super_admin/${id}`,

        data
    );

    return response.data;
};


export const deleteSuperAdmin = async (
    id: number
) => {

    const response = await api.delete(
        `/super_admin/${id}`
    );

    return response.data;
};

// CHANGE PASSWORD
export const changeSuperAdminPassword =
    async (

        id: number,

        newPassword: string
    ) => {

        const response =
            await api.put(

                `/super_admin/${id}/change-password`,

                {

                    new_password:
                        newPassword,
                }
            );

        return response.data;
    };