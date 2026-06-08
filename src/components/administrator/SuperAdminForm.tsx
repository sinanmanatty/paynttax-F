import { useEffect, useMemo, useState } from "react";

import Select from "react-select";

import countryList from "react-select-country-list";
import PasswordChangeSection from "../common/PasswordChangeSection";

// 1. ADD prop
type Props = {
    mode?: "create" | "edit";
    initialData?: any;
    onSubmit?: (data: any) => void;
    onStatusChange?: (status: string) => void;
    isSelfProfile?: boolean;  // ← ADD THIS
};

export default function SuperAdminForm({
    mode = "create",
    initialData,
    onSubmit,
    onStatusChange,
    isSelfProfile = false,  // ← ADD THIS
}: Props) {

    const [passwordError, setPasswordError] = useState("");

    const [form, setForm] = useState({

        fullName: "",

        username: "",

        email: "",

        country: "",

        phone: "",

        password: "",

        confirmPassword: "",

        status: "Active",
    });


    // LOAD EDIT DATA
    useEffect(() => {

        // EDIT
        if (mode === "edit" && initialData) {

            setForm({

                fullName:
                    initialData.fullName || "",

                username:
                    initialData.username || "",

                email:
                    initialData.email || "",

                country:
                    initialData.country || "",

                phone:
                    initialData.phone || "",

                password: "",

                confirmPassword: "",

                status:
                    initialData.status || "Active",
            });
        }


        // CREATE RESET
        if (mode === "create") {

            setForm({

                fullName: "",

                username: "",

                email: "",

                country: "",

                phone: "",

                password: "",

                confirmPassword: "",

                status: "Active",
            });
        }

    }, [initialData, mode]);

    // SEND DATA TO PARENT
    useEffect(() => {

        onSubmit?.(form);

    }, [form]);


    const countries = useMemo(
        () => countryList().getData(),
        []
    );


    const handleChange = (
        e: React.ChangeEvent<
            HTMLInputElement
        >
    ) => {

        setForm({

            ...form,

            [e.target.name]:
                e.target.value,
        });
    };

    useEffect(() => {

        (
            window as any
        ).superAdminProfileSubmit =
            () => form;

        return () => {

            delete (
                window as any
            ).superAdminProfileSubmit;
        };

    }, [form]);

    useEffect(() => {

        if (
            mode === "create" &&
            form.confirmPassword
        ) {

            if (
                form.password !==
                form.confirmPassword
            ) {

                setPasswordError(
                    "Passwords do not match"
                );

            } else {

                setPasswordError("");
            }
        }

    }, [
        form.password,
        form.confirmPassword,
        mode
    ]);

    return (

        <div className="flex flex-col h-full">

            <div className="
                flex-1
                overflow-y-auto
                px-5
                pb-5
                space-y-4
                text-sm
            ">

                {/* FULL NAME */}
                <div>
                    <label>
                        Full Name
                    </label>
                    <input
                        type="text"
                        name="fullName"
                        value={form.fullName}
                        placeholder="Full Name"
                        className="input"
                        onChange={handleChange}
                    />
                </div>
                {/* USERNAME */}
                <div>

                    <label>
                        Username
                        <span className="text-red-500 ml-1">*</span>
                    </label>

                    <input
                        type="text"
                        name="username"
                        value={form.username}
                        placeholder="Username"
                        className="input"
                        onChange={handleChange}
                    />

                </div>


                {/* EMAIL */}
                <div>

                    <label>
                        Email
                        <span className="text-red-500 ml-1">*</span>
                    </label>

                    <input
                        type="email"
                        name="email"
                        value={form.email}
                        placeholder="Email"
                        className="input"
                        onChange={handleChange}
                    />

                </div>


                {/* PHONE */}
                <div>

                    <label>
                        Phone
                    </label>

                    <input
                        type="text"
                        name="phone"
                        value={form.phone}
                        placeholder="Phone"
                        className="input"
                        onChange={handleChange}
                    />

                </div>


                {/* COUNTRY */}
                <div>

                    <label className="mb-1 block">
                        Country
                        <span className="text-red-500 ml-1">*</span>
                    </label>

                    <Select
                        options={countries}
                        isSearchable
                        placeholder="Search Country..."

                        isDisabled={
                            mode === "edit"
                        }

                        value={countries.find(
                            (country) =>
                                country.label ===
                                form.country
                        )}

                        onChange={(selected: any) => {

                            setForm({

                                ...form,

                                country:
                                    selected?.label || "",
                            });
                        }}
                    />

                </div>

                {/* PASSWORD */}
                <PasswordChangeSection

                    form={form}

                    setForm={setForm}

                    showCurrentPassword={false}

                    mode={mode}
                />

                {/* STATUS BUTTON */}
                {mode === "edit" && !isSelfProfile && (  // ← ADD !isSelfProfile
                    <div>
                        <label className="block mb-2">Status</label>
                        <button
                            type="button"
                            onClick={() =>
                                onStatusChange?.(
                                    form.status === "Active" ? "Suspended" : "Active"
                                )
                            }
                            className={
                                form.status === "Active"
                                    ? "w-full py-2 rounded-lg bg-red-500 text-white"
                                    : "w-full py-2 rounded-lg bg-green-500 text-white"
                            }
                        >
                            {form.status === "Active" ? "Suspend" : "Unsuspend"}
                        </button>
                    </div>
                )}

            </div>

        </div>
    );
}