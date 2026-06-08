import { useEffect, useState } from "react";
import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import { useTableFilter } from "../../components/hooks/useTableFilter";
import { adminRequestColumns } from "../../components/administrator/adminRequestColumns";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";
import {
    getAllAdmins,
    updateAdmin,
    deleteAdmin,
} from "../../services/adminService";

export default function AdminRequestsPage() {

    const [requests, setRequests] = useState<any[]>([]);
    const [openDeletePopup, setOpenDeletePopup] = useState(false);
    const [selectedRequest, setSelectedRequest] = useState<any>(null);
    const [openSuspendPopup, setOpenSuspendPopup] = useState(false);
    const [selectedSuspendRequest, setSelectedSuspendRequest] = useState<any>(null);

    // LOAD REQUESTS
    const loadRequests = async () => {

        try {

            const response = await getAllAdmins();

            const formattedData = (response.data || []).map(
                (admin: any) => ({

                    ...admin,

                    // SUPER ADMIN
                    superAdmin:
                        admin.created_by_super_admin || "-",

                    // ADMIN
                    company:
                        admin.company_name,

                    // EXPIRY
                    duration:
                        admin.expiry,

                    // COUNTRY
                    country:
                        admin.country,

                    // FLAG
                    flag:
                        admin.flag || "🌍",

                    // ACTION FUNCTION
                    onAction:
                        handleAction,

                    // EXPANDABLE DETAILS
                    info: [

                        {
                            label: "Company Name",
                            value: admin.company_name,
                        },

                        {
                            label: "Admin Name",
                            value: admin.admin_name,
                        },

                        {
                            label: "Username",
                            value: admin.username,
                        },

                        {
                            label: "Email",
                            value: admin.email,
                        },

                        {
                            label: "Phone",
                            value: admin.phone,
                        },

                        {
                            label: "Country",
                            value: admin.country,
                        },

                        {
                            label: "City",
                            value: admin.city,
                        },

                        {
                            label: "Address",
                            value: admin.address,
                        },

                        {
                            label: "Tax Number",
                            value: admin.tax_number,
                        },

                        {
                            label: "Plan",
                            value: admin.plan,
                        },

                        {
                            label: "Allowed Users",
                            value: admin.allowed_users,
                        },

                        {
                            label: "Allowed Branches",
                            value: admin.allowed_branches,
                        },

                        {
                            label: "Expiry",
                            value: admin.expiry,
                        },

                        {
                            label: "Roles",
                            value:
                                admin.custom_roles?.join(", "),
                        },

                        {
                            label: "Status",
                            value: admin.status,
                        },
                    ],
                })
            );

            setRequests(formattedData);

        } catch (error) {

            console.log(error);
        }
    };

    useEffect(() => {

        loadRequests();

    }, []);

    // ACTIONS
    const handleAction = async (
        type: string,
        row: any
    ) => {

        try {

            // ACCEPT
            if (type === "accept") {

                await updateAdmin(
                    row.id,
                    {
                        status: "Active",
                    }
                );
            }

            // REJECT
            if (type === "reject") {

                await updateAdmin(
                    row.id,
                    {
                        status: "Rejected",
                    }
                );
            }

            // SUSPEND
            if (type === "suspend") {

                setSelectedSuspendRequest(row);

                setOpenSuspendPopup(true);

                return;
            }

            // UNSUSPEND
            if (type === "unsuspend") {

                await updateAdmin(
                    row.id,
                    {
                        status: "Active",
                    }
                );
            }

            // DELETE
            if (type === "delete") {

                await deleteAdmin(
                    row.id
                );
            }

            // RELOAD
            loadRequests();

        } catch (error) {

            console.log(error);
        }
    };

    // FILTER
    const {
        filteredData,
        applyFilter,
    } = useTableFilter(requests);

    // FILTER OPTIONS
    const filterColumns = adminRequestColumns

        .filter(
            (col) =>
                col.key &&
                col.label
        )

        .map((col) => ({

            key:
                col.key as string,

            label:
                col.label as string,
        }));

    const handleDeleteRequest = (
        row: any
    ) => {

        setSelectedRequest(row);

        setOpenDeletePopup(true);
    };

    const handleConfirmDelete = async () => {

        try {

            await deleteAdmin(
                selectedRequest.id
            );

            setOpenDeletePopup(false);

            loadRequests();

        } catch (error) {

            console.log(error);
        }
    };

    const handleSuspendRequest = (
        row: any
    ) => {

        setSelectedSuspendRequest(row);

        setOpenSuspendPopup(true);
    };

    const handleConfirmSuspend =
        async () => {

            try {

                await updateAdmin(
                    selectedSuspendRequest.id,
                    {
                        status: "Suspended",
                    }
                );

                setOpenSuspendPopup(false);

                loadRequests();

            } catch (error) {

                console.log(error);
            }
        };

    return (

        <Layout>

            <div className="space-y-3">

                {/* BREADCRUMB */}
                <Breadcrumb type="Admin_Requests" />

                <MineWhiteBody>

                    {/* HEADER */}
                    <BillingHeaderCard
                        type="Admin_Requests"
                    />

                    {/* SEARCH */}
                    <SearchAndNavigateRow
                        columns={filterColumns}
                        onFilter={(filters) =>
                            applyFilter(filters)
                        }
                    />

                    {/* TABLE */}
                    <div className="p-4">

                        <NormalTable
                            columns={adminRequestColumns}
                            data={filteredData}
                            pagination
                            expandable
                            actions={{
                                delete: true,
                                print: true,
                            }}
                            onActionClick={(type, row) => {

                                if (type === "delete") {

                                    handleDeleteRequest(row);
                                }

                                if (type === "suspend") {

                                    handleSuspendRequest(row);
                                }
                            }}
                        />

                    </div>

                </MineWhiteBody>

            </div>

            <DeleteConfirmPopup
                open={openDeletePopup}
                title="Delete Request"
                message="Are you sure you want to delete this request?"
                onClose={() =>
                    setOpenDeletePopup(false)
                }
                onConfirm={handleConfirmDelete}
            />

            <DeleteConfirmPopup
                open={openSuspendPopup}
                title="Suspend Admin"
                message="Are you sure you want to suspend this admin?"
                onClose={() =>
                    setOpenSuspendPopup(false)
                }
                onConfirm={handleConfirmSuspend}
            />

        </Layout>
    );
}