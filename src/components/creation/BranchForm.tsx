import { useState } from "react";

export default function BranchForm() {
    const [form, setForm] = useState({
        name: "",
        code: "",
        type: "",
        description: "",
        address: "",
        city: "",
        state: "",
        country: "",
        zip: "",
        contactPerson: "",
        phone: "",
        email: "",
    });

    const handleChange = (
        e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
    ) => {
        setForm({
            ...form,
            [e.target.name]: e.target.value,
        });
    };

    return (
        <div className="flex flex-col h-full">

            {/* FORM */}
            <div className="flex-1 overflow-y-auto p-4 space-y-5 text-sm">

                {/* 🔹 Branch Details */}
                <div>
                    <p className="font-semibold border-l-2 border-blue-600 pl-2 mb-3">
                        Branch Details
                    </p>

                    <div>
                        <label className="label">Branch Name</label>
                        <input name="name" className="input" placeholder="e.g. Singapore Innovation Center" onChange={handleChange} />
                    </div>

                    <div className="flex gap-2 mt-3">
                        <div className="w-1/2">
                            <label className="label">Branch Code</label>
                            <input name="code" className="input" placeholder="SIN-001" onChange={handleChange} />
                        </div>

                        <div className="w-1/2">
                            <label className="label">Branch Type</label>
                            <select name="type" className="input" onChange={handleChange}>
                                <option>Corporate</option>
                                <option>Regional</option>
                            </select>
                        </div>
                    </div>

                    <div className="mt-3">
                        <label className="label">Description</label>
                        <textarea name="description" className="input h-20" placeholder="Briefly describe the branch purpose..." onChange={handleChange} />
                    </div>
                </div>

                {/* 🔹 Location */}
                <div>
                    <p className="font-semibold border-l-2 border-green-600 pl-2 mb-3">
                        Location Details
                    </p>

                    <div>
                        <label className="label">Address</label>
                        <input name="address" className="input" placeholder="Full street address..." onChange={handleChange} />
                    </div>

                    <div className="flex gap-2 mt-3">
                        <div className="w-1/2">
                            <label className="label">City</label>
                            <input name="city" className="input" placeholder="City name" onChange={handleChange} />
                        </div>

                        <div className="w-1/2">
                            <label className="label">State / Province</label>
                            <input name="state" className="input" placeholder="State" onChange={handleChange} />
                        </div>
                    </div>

                    <div className="flex gap-2 mt-3">
                        <div className="w-1/2">
                            <label className="label">Country</label>
                            <select name="country" className="input" onChange={handleChange}>
                                <option>United States</option>
                                <option>India</option>
                            </select>
                        </div>

                        <div className="w-1/2">
                            <label className="label">Zip Code</label>
                            <input name="zip" className="input" placeholder="12345" onChange={handleChange} />
                        </div>
                    </div>
                </div>

                {/* 🔹 Contact */}
                <div>
                    <p className="font-semibold border-l-2 border-orange-500 pl-2 mb-3">
                        Contact Information
                    </p>

                    <div>
                        <label className="label">Contact Person Name</label>
                        <input name="contactPerson" className="input" placeholder="Full name of branch manager" onChange={handleChange} />
                    </div>

                    <div className="mt-3">
                        <label className="label">Phone Number</label>
                        <input name="phone" className="input" placeholder="+1 (555) 000-0000" onChange={handleChange} />
                    </div>

                    <div className="mt-3">
                        <label className="label">Email Address</label>
                        <input name="email" className="input" placeholder="manager@company.com" onChange={handleChange} />
                    </div>
                </div>

                {/* BUTTONS */}
                <div className="p-4 border-t bg-white flex gap-3">
                    <button className="flex-1 bg-blue-700 text-white py-2 rounded-md">
                        CREATE
                    </button>
                    <button className="flex-1 bg-gray-300 text-gray-700 py-2 rounded-md">
                        CANCEL
                    </button>
                </div>

            </div>
        </div>
    );
}