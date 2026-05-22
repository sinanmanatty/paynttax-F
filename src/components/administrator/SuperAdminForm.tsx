import { useState } from "react";
import Select from "react-select";
import countryList from "react-select-country-list";
import { useMemo } from "react";

type Props = {
    mode?: "create" | "edit";
    initialData?: any;
};

export default function SuperAdminForm({ mode = "create", initialData }: Props) {

    const [form, setForm] = useState(
        initialData || {
            fullName: "",
            username: "",
            email: "",
            country: "",
            phone: "",
            password: "",
            confirmPassword: "",
        }
    );

    const countries = useMemo(
        () => countryList().getData(),
        []
    );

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
                        value={form.fullName}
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
                        value={form.username}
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
                        value={form.email}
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
                    </label>

                    <Select
                        options={countries}
                        isSearchable
                        placeholder="Search Country..."
                        isDisabled={mode === "edit"}
                        value={countries.find(
                            (country) =>
                                country.label === form.country
                        )}
                        onChange={(selected: any) => {
                            setForm({
                                ...form,
                                country: selected?.label || "",
                            });
                        }}
                    />
                </div>
                {/* PASSWORD */}
                <div>
                    <label>Password</label>

                    <input
                        type="password"
                        name="password"
                        value={form.password}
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
                        value={form.confirmPassword}
                        placeholder="Confirm Password"
                        className="input"
                        onChange={handleChange}
                    />
                </div>


                {/* SUSPEND */}
                {mode !== "edit" && (
                    <button
                        type="button"
                        className="px-5 py-2 rounded-lg border border-red-500 text-red-500 hover:bg-red-50"
                    >
                        Suspend
                    </button>
                )}



            </div>
        </div>
    );
}