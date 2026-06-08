import { useEffect, useState } from "react";

interface BranchFormProps {
    mode?: "create" | "edit";
    initialData?: any;
    setFormData?: (data: any) => void;
    onStatusChange?: (status: string) => void;
}

export default function BranchForm({
    mode = "create",
    initialData,
    setFormData,
    onStatusChange,
}: BranchFormProps) {

    const [form, setForm] = useState({
        name: "",
        code: "",
        type: "Corporate",
        description: "",
        address: "",
        city: "",
        state: "",
        country: "India",
        zip: "",
        contact_person: "",
        phone: "",
        email: "",
        status: "Active",
    });

    useEffect(() => {

        if (
            mode === "edit" &&
            initialData
        ) {

            setForm({

                name: initialData.name || "",
                code: initialData.code || "",
                type: initialData.type || "Corporate",
                description: initialData.description || "",
                address: initialData.address || "",
                city: initialData.city || "",
                state: initialData.state || "",
                country: initialData.country || "India",
                zip: initialData.zip || "",
                contact_person: initialData.contact_person || "",
                phone: initialData.phone || "",
                email: initialData.email || "",
                status: initialData.status || "Active",

            });

        } else {

            setForm({

                name: "",
                code: "",
                type: "Corporate",
                description: "",
                address: "",
                city: "",
                state: "",
                country: "India",
                zip: "",
                contact_person: "",
                phone: "",
                email: "",
                status: "Active",

            });

        }

    }, [mode, initialData]);

    useEffect(() => {

        setFormData?.(form);

    }, [form, setFormData]);

    const handleChange = (
        e: React.ChangeEvent<
            HTMLInputElement |
            HTMLTextAreaElement |
            HTMLSelectElement
        >
    ) => {

        setForm({

            ...form,

            [e.target.name]:
                e.target.value,
        });
    };

    return (

        <div className="flex flex-col h-full">

            <div className="flex-1 overflow-y-auto p-4 space-y-5 text-sm">

                {/* BRANCH DETAILS */}
                <div>

                    <p className="font-semibold border-l-2 border-blue-600 pl-2 mb-3">
                        Branch Details
                    </p>

                    <div>

                        <label className="label">
                            Branch Name
                        </label>

                        <input
                            name="name"
                            value={form.name}
                            className="input"
                            placeholder="e.g. Singapore Innovation Center"
                            onChange={handleChange}
                        />

                    </div>

                    <div className="flex gap-2 mt-3">

                        <div className="w-1/2">

                            <label className="label">
                                Branch Code
                            </label>

                            <input
                                name="code"
                                value={form.code}
                                className="input"
                                placeholder="SIN-001"
                                onChange={handleChange}
                            />

                        </div>

                        <div className="w-1/2">

                            <label className="label">
                                Branch Type
                            </label>

                            <select
                                name="type"
                                value={form.type}
                                className="input"
                                onChange={handleChange}
                            >
                                <option value="Corporate">
                                    Corporate
                                </option>

                                <option value="Regional">
                                    Regional
                                </option>
                            </select>

                        </div>

                    </div>

                    <div className="mt-3">

                        <label className="label">
                            Description
                        </label>

                        <textarea
                            name="description"
                            value={form.description}
                            className="input h-20"
                            placeholder="Briefly describe the branch purpose..."
                            onChange={handleChange}
                        />

                    </div>

                </div>

                {/* LOCATION DETAILS */}
                <div>

                    <p className="font-semibold border-l-2 border-green-600 pl-2 mb-3">
                        Location Details
                    </p>

                    <div>

                        <label className="label">
                            Address
                        </label>

                        <input
                            name="address"
                            value={form.address}
                            className="input"
                            placeholder="Full street address..."
                            onChange={handleChange}
                        />

                    </div>

                    <div className="flex gap-2 mt-3">

                        <div className="w-1/2">

                            <label className="label">
                                City
                            </label>

                            <input
                                name="city"
                                value={form.city}
                                className="input"
                                placeholder="City name"
                                onChange={handleChange}
                            />

                        </div>

                        <div className="w-1/2">

                            <label className="label">
                                State / Province
                            </label>

                            <input
                                name="state"
                                value={form.state}
                                className="input"
                                placeholder="State"
                                onChange={handleChange}
                            />

                        </div>

                    </div>

                    <div className="flex gap-2 mt-3">

                        <div className="w-1/2">

                            <label className="label">
                                Country
                            </label>

                            <select
                                name="country"
                                value={form.country}
                                className="input"
                                onChange={handleChange}
                            >
                                <option value="India">
                                    India
                                </option>

                                <option value="United States">
                                    United States
                                </option>

                                <option value="United Kingdom">
                                    United Kingdom
                                </option>

                                <option value="UAE">
                                    UAE
                                </option>
                            </select>

                        </div>

                        <div className="w-1/2">

                            <label className="label">
                                Zip Code
                            </label>

                            <input
                                name="zip"
                                value={form.zip}
                                className="input"
                                placeholder="12345"
                                onChange={handleChange}
                            />

                        </div>

                    </div>

                </div>

                {/* CONTACT DETAILS */}
                <div>

                    <p className="font-semibold border-l-2 border-orange-500 pl-2 mb-3">
                        Contact Information
                    </p>

                    <div>

                        <label className="label">
                            Contact Person Name
                        </label>

                        <input
                            name="contact_person"
                            value={form.contact_person}
                            className="input"
                            placeholder="Full name of branch manager"
                            onChange={handleChange}
                        />

                    </div>

                    <div className="mt-3">

                        <label className="label">
                            Phone Number
                        </label>

                        <input
                            name="phone"
                            value={form.phone}
                            className="input"
                            placeholder="+91 9876543210"
                            onChange={handleChange}
                        />

                    </div>

                    <div className="mt-3">

                        <label className="label">
                            Email Address
                        </label>

                        <input
                            name="email"
                            type="email"
                            value={form.email}
                            className="input"
                            placeholder="manager@company.com"
                            onChange={handleChange}
                        />

                    </div>

                </div>

                {/* STATUS BUTTONS */}
                {
                    mode === "edit" && (

                        <div className="border-t pt-4">

                            {
                                form.status === "Active" ? (

                                    <button
                                        type="button"
                                        className="
                                            w-full
                                            rounded-lg
                                            bg-red-600
                                            py-2
                                            text-white
                                        "
                                        onClick={() =>
                                            onStatusChange?.(
                                                "Suspended"
                                            )
                                        }
                                    >
                                        Suspend Branch
                                    </button>

                                ) : (

                                    <button
                                        type="button"
                                        className="
                                            w-full
                                            rounded-lg
                                            bg-green-600
                                            py-2
                                            text-white
                                        "
                                        onClick={() =>
                                            onStatusChange?.(
                                                "Active"
                                            )
                                        }
                                    >
                                        Activate Branch
                                    </button>

                                )
                            }

                        </div>

                    )
                }

            </div>

        </div>
    );
}