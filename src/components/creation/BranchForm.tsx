import { useEffect, useState } from "react";
import { getNames } from "country-list";
import Select from "react-select";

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
        po_box: "",
        trn: "",
        contact_person: "",
        phone: "",
        email: "",
        logo: null,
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
                po_box: initialData.po_box || "",
                trn: initialData.trn || "",
                logo: initialData.logo || null,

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
                po_box: "",
                trn: "",
                logo: null,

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
            [e.target.name]: e.target.value,
        });
    };

    const countries = getNames().map((country) => ({
        value: country,
        label: country,
    }));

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
                            Branch Name<span className="text-red-500">*</span>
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
                                Branch Code<span className="text-red-500">*</span>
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
                                Branch Type<span className="text-red-500">*</span>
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
                            Address<span className="text-red-500">*</span>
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
                                City<span className="text-red-500">*</span>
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
                                State / Province<span className="text-red-500">*</span>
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
                                Country<span className="text-red-500">*</span>
                            </label>

                            <Select
                                options={countries}
                                value={countries.find(
                                    (country) => country.value === form.country
                                )}
                                onChange={(selected) =>
                                    setForm({
                                        ...form,
                                        country: selected?.value || "",
                                    })
                                }
                                placeholder="Search country..."
                                isSearchable
                            />

                        </div>

                        <div className="w-1/2">

                            <label className="label">
                                Zip Code<span className="text-red-500">*</span>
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
                            Contact Person Name<span className="text-red-500">*</span>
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
                            Phone Number<span className="text-red-500">*</span>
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
                            Email Address<span className="text-red-500">*</span>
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
                <div className="flex gap-2 mt-3">

                    <div className="w-1/2">

                        <label className="label">
                            PO Box <span className="text-red-500">*</span>
                        </label>

                        <input
                            name="po_box"
                            value={form.po_box}
                            className="input"
                            placeholder="PO Box Number"
                            onChange={handleChange}
                        />

                    </div>

                    <div className="w-1/2">

                        <label className="label">
                            TRN <span className="text-red-500">*</span>
                        </label>

                        <input
                            name="trn"
                            value={form.trn}
                            className="input"
                            placeholder="Tax Registration Number"
                            onChange={handleChange}
                        />

                    </div>

                </div>
                <div className="mt-3">

                    <label className="label">
                        Branch Logo
                    </label>

                    <input
                        type="file"
                        accept="image/*"
                        className="input"
                        onChange={(e) =>
                            setForm({
                                ...form,
                                logo: e.target.files?.[0] || null,
                            })
                        }
                    />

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