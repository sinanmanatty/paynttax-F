import { useState } from "react";

const companyOptions = [
  "ABC Trading",
  "Dubai Hyper Market",
  "Emirates Wholesale",
];

export default function AdminForm() {
  const [form, setForm] = useState({
    username: "",
    fullName: "",
    company: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
    plan: "",
    allowedUsers: "",
    allowedBranches: "",
    expiryDate: "",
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

      {/* SCROLL AREA */}
      <div className="flex-1 overflow-y-auto px-5 pb-5 space-y-4 text-sm">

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

        {/* ADMIN NAME */}
        <div>
          <label>Admin Name</label>

          <input
            type="text"
            name="fullName"
            placeholder="Admin Name"
            className="input"
            onChange={handleChange}
          />
        </div>

        {/* COMPANY SELECT */}
        <div>
          <label>Select Company</label>

          <select
            name="company"
            className="input"
            onChange={handleChange}
          >
            <option value="">
              Select Company
            </option>

            {companyOptions.map((company) => (
              <option
                key={company}
                value={company}
              >
                {company}
              </option>
            ))}
          </select>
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

        {/* PLAN */}
        <div>
          <label>Plan</label>

          <select
            name="plan"
            className="input"
            onChange={handleChange}
          >
            <option value="">
              Select Plan
            </option>

            <option value="Basic">
              Basic
            </option>

            <option value="Standard">
              Standard
            </option>

            <option value="Premium">
              Premium
            </option>
          </select>
        </div>

        {/* ALLOWED USERS */}
        <div>
          <label>Allowed Users</label>

          <input
            type="number"
            name="allowedUsers"
            placeholder="Allowed Users"
            className="input"
            onChange={handleChange}
          />
        </div>

        {/* ALLOWED BRANCHES */}
        <div>
          <label>Allowed Branches</label>

          <input
            type="number"
            name="allowedBranches"
            placeholder="Allowed Branches"
            className="input"
            onChange={handleChange}
          />
        </div>

        {/* EXPIRY DATE */}
        <div>
          <label>Expiry Date</label>

          <input
            type="date"
            name="expiryDate"
            className="input"
            onChange={handleChange}
          />
        </div>

      </div>
    </div>
  );
}