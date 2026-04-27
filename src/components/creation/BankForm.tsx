import { useState } from "react";

export default function BankForm() {
    const [form, setForm] = useState({
        name: "",
        localName: "",
        accountNumber: "",
        accountName: "",
        iban: "",
        swift: "",
        branchName: "",
        branchAddress: "",
        isPrimary: false,
        isDefault: false,
    });

    const handleChange = (
        e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
    ) => {
        const { name, value } = e.target;

        if (e.target instanceof HTMLInputElement && e.target.type === "checkbox") {
            setForm({
                ...form,
                [name]: e.target.checked,
            });
        } else {
            setForm({
                ...form,
                [name]: value,
            });
        }
    };

    return (
        <div className="flex flex-col h-full">

            {/* 🔥 SCROLL AREA */}
            <div className="flex-1 overflow-y-auto pb-4 space-y-4 text-sm">

                {/* Bank Name */}
                <div>
                    <label>Bank Name</label>
                    <input
                        name="name"
                        className="input"
                        placeholder="Bank Name"
                        onChange={handleChange}
                    />
                </div>

                {/* Local Name */}
                <div>
                    <label>Bank Local Name</label>
                    <input
                        name="localName"
                        className="input"
                        placeholder="Bank Local Name"
                        onChange={handleChange}
                    />
                </div>

                {/* Account Number */}
                <div>
                    <label>Account Number</label>
                    <input
                        name="accountNumber"
                        className="input"
                        placeholder="Account Number"
                        onChange={handleChange}
                    />
                </div>

                {/* Account Name */}
                <div>
                    <label>Account Name</label>
                    <input
                        name="accountName"
                        className="input"
                        placeholder="Account Name"
                        onChange={handleChange}
                    />
                </div>

                {/* IBAN */}
                <div>
                    <label>IBAN Code</label>
                    <input
                        name="iban"
                        className="input"
                        placeholder="IBAN Code"
                        onChange={handleChange}
                    />
                </div>

                {/* SWIFT */}
                <div>
                    <label>SWIFT Code</label>
                    <input
                        name="swift"
                        className="input"
                        placeholder="SWIFT Code"
                        onChange={handleChange}
                    />
                </div>

                {/* Branch Name */}
                <div>
                    <label>Branch Name</label>
                    <input
                        name="branchName"
                        className="input"
                        placeholder="Branch Name"
                        onChange={handleChange}
                    />
                </div>

                {/* Branch Address */}
                <div>
                    <label>Branch Address</label>
                    <textarea
                        name="branchAddress"
                        className="input h-20 resize-none"
                        placeholder="Branch Address"
                        onChange={handleChange}
                    />
                </div>

                {/* Checkboxes */}
                <div className="space-y-2 pt-2">
                    <label className="flex items-center gap-2 text-xs">
                        <input
                            type="checkbox"
                            name="isPrimary"
                            onChange={handleChange}
                        />
                        set as Primary Account
                    </label>

                    <label className="flex items-center gap-2 text-xs">
                        <input
                            type="checkbox"
                            name="isDefault"
                            onChange={handleChange}
                        />
                        set as default in Invoice Print
                    </label>
                </div>

            </div>

            {/* 🔥 FIXED BUTTON FOOTER */}
            <div className="pt-4 border-t border-gray-300 bg-white flex gap-3">

                <button className="flex-1 bg-blue-700 text-white py-2 rounded-md">
                    CREATE
                </button>

                <button className="flex-1 bg-gray-300 text-gray-700 py-2 rounded-md">
                    CANCEL
                </button>

            </div>

        </div>
    );
}