import { useState } from "react";

type Props = {
  mode?: "create" | "edit";
  initialData?: any;
};


export default function CompanyForm({ mode, initialData }: Props) {

  console.log(mode);
  console.log(initialData);
  
  const [form, setForm] = useState({
    companyName: "",
    ownerName: "",
    email: "",
    phone: "",
    city: "",
    address: "",
    taxNumber: "",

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

        {/* COMPANY NAME */}
        <div>
          <label>Company Name</label>

          <input
            type="text"
            name="companyName"
            placeholder="Company Name"
            className="input"
            onChange={handleChange}
          />
        </div>

        {/* OWNER */}
        <div>
          <label>Owner Name</label>

          <input
            type="text"
            name="ownerName"
            placeholder="Owner Name"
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

        {/* CITY */}
        <div>
          <label>City</label>

          <input
            type="text"
            name="city"
            placeholder="City"
            className="input"
            onChange={handleChange}
          />
        </div>

        {/* ADDRESS */}
        <div>
          <label>Address</label>

          <input
            type="text"
            name="address"
            placeholder="Address"
            className="input"
            onChange={handleChange}
          />
        </div>

      </div>
    </div>
  );
}