import { useState } from "react";

export default function SuperUserForm() {

    const [form, setForm] = useState({
        fullName: "",
        username: "",
        email: "",
        phone: "",

        country: "",

        currency: "",

        vat: "",

        timezone: "",

        password: "",
        confirmPassword: "",
    });

    const handleChange = (
        e: React.ChangeEvent<
            HTMLInputElement | HTMLSelectElement
        >
    ) => {
        setForm({
            ...form,
            [e.target.name]: e.target.value,
        });
    };

    return (
        <div className="flex flex-col h-full">

            <div className="flex-1 overflow-y-auto px-5 pb-5 space-y-4 text-sm">

                {/* FULL NAME */}
                <div>
                    <label>Full Name</label>

                    <input
                        type="text"
                        name="fullName"
                        placeholder="Full Name"
                        className="input"
                        onChange={handleChange}
                    />
                </div>

                {/* USERNAME */}
                <div>
                    <label>Username</label>

                    <input
                        type="text"
                        name="username"
                        placeholder="Username"
                        className="input"
                        onChange={handleChange}
                    />
                </div>

                {/* EMAIL */}
                <div>
                    <label>Email</label>

                    <input
                        type="email"
                        name="email"
                        placeholder="Email"
                        className="input"
                        onChange={handleChange}
                    />
                </div>

                {/* PHONE */}
                <div>
                    <label>Phone</label>

                    <input
                        type="text"
                        name="phone"
                        placeholder="Phone"
                        className="input"
                        onChange={handleChange}
                    />
                </div>

                {/* COUNTRY */}
                <div>
                    <label>Country</label>

                    <select
                        name="country"
                        className="input"
                        onChange={handleChange}
                    >
                        <option value="">
                            Select Country
                        </option>

                        <option value="UAE">
                            UAE
                        </option>

                        <option value="Qatar">
                            Qatar
                        </option>

                        <option value="Oman">
                            Oman
                        </option>

                        <option value="India">
                            India
                        </option>
                    </select>
                </div>

                {/* CURRENCY */}
                <div>
                    <label>Currency</label>

                    <select
                        name="currency"
                        className="input"
                        onChange={handleChange}
                    >
                        <option value="">
                            Select Currency
                        </option>

                        <option value="AED">
                            AED
                        </option>

                        <option value="QAR">
                            QAR
                        </option>

                        <option value="OMR">
                            OMR
                        </option>

                        <option value="INR">
                            INR
                        </option>
                    </select>
                </div>

                {/* VAT */}
                <div>
                    <label>VAT / GST %</label>

                    <input
                        type="number"
                        name="vat"
                        placeholder="Tax Percentage"
                        className="input"
                        onChange={handleChange}
                    />
                </div>

                {/* TIMEZONE */}
                <div>
                    <label>Timezone</label>

                    <select
                        name="timezone"
                        className="input"
                        onChange={handleChange}
                    >
                        <option value="">
                            Select Timezone
                        </option>

                        <option value="Asia/Dubai">
                            Asia/Dubai
                        </option>

                        <option value="Asia/Qatar">
                            Asia/Qatar
                        </option>

                        <option value="Asia/Muscat">
                            Asia/Muscat
                        </option>

                        <option value="Asia/Kolkata">
                            Asia/Kolkata
                        </option>
                    </select>
                </div>

                {/* PASSWORD */}
                <div>
                    <label>Password</label>

                    <input
                        type="password"
                        name="password"
                        placeholder="Password"
                        className="input"
                        onChange={handleChange}
                    />
                </div>

                {/* CONFIRM PASSWORD */}
                <div>
                    <label>Confirm Password</label>

                    <input
                        type="password"
                        name="confirmPassword"
                        placeholder="Confirm Password"
                        className="input"
                        onChange={handleChange}
                    />
                </div>


                    {/* SUSPEND */}
                    <button
                        type="button"
                        className="px-5 py-2 rounded-lg border border-red-500 text-red-500 hover:bg-red-50"
                    >
                        Suspend
                    </button>

             

            </div>
        </div>
    );
}