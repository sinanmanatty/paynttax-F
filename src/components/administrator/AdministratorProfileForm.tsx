import { useState } from "react";

type Props = {
  initialData?: any;
};

export default function AdministratorProfileForm({
  initialData,
}: Props) {

  const [form, setForm] = useState({
    fullName: initialData?.fullName || "",
    username: initialData?.username || "",
    email: initialData?.email || "",
    phone: initialData?.phone || "",
    companyAddress:
      initialData?.companyAddress || "",
    password: "",
    confirmPassword: "",
  });

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement
    >
  ) => {

    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  };

  return (
    <div className="flex flex-col h-full bg-white">

      {/* BODY */}
      <div
        className="
          flex-1
          overflow-y-auto
          px-5
          space-y-4
          text-sm
        "
      >

        {/* FULL NAME */}
        <div className="space-y-1">

          <label className="text-slate-700 font-medium">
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
        <div className="space-y-1">

          <label className="text-slate-700 font-medium">
            Username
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
        <div className="space-y-1">

          <label className="text-slate-700 font-medium">
            Email Address
          </label>

          <input
            type="email"
            name="email"
            value={form.email}
            placeholder="Email Address"
            className="input"
            onChange={handleChange}
          />

        </div>

        {/* PHONE */}
        <div className="space-y-1">

          <label className="text-slate-700 font-medium">
            Phone Number
          </label>

          <input
            type="text"
            name="phone"
            value={form.phone}
            placeholder="Phone Number"
            className="input"
            onChange={handleChange}
          />

        </div>

        {/* PASSWORD */}
        <div className="space-y-1">

          <label className="text-slate-700 font-medium">
            New Password
          </label>

          <input
            type="password"
            name="password"
            value={form.password}
            placeholder="New Password"
            className="input"
            onChange={handleChange}
          />

        </div>

        {/* CONFIRM PASSWORD */}
        <div className="space-y-1">

          <label className="text-slate-700 font-medium">
            Confirm Password
          </label>

          <input
            type="password"
            name="confirmPassword"
            value={form.confirmPassword}
            placeholder="Confirm Password"
            className="input"
            onChange={handleChange}
          />

        </div>

        {/* COMPANY ADDRESS */}
        <div className="space-y-1">

          <label className="text-slate-700 font-medium">
            Company Address
          </label>

          <textarea
            name="companyAddress"
            value={form.companyAddress}
            placeholder="Company Address"
            rows={4}
            className="input resize-none py-3"
            onChange={handleChange}
          />

        </div>

      </div>

    </div>
  );
}