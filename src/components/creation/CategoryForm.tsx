import { useState } from "react";

export default function CategoryForm() {
  const [form, setForm] = useState({
    name: "",
    localName: "",
    parent: "",
    isOnline: false,
    image: null as File | null,
  });

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const target = e.target;

    setForm({
      ...form,
      [target.name]:
        target instanceof HTMLInputElement && target.type === "checkbox"
          ? target.checked
          : target.value,
    });
  };

  const handleImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setForm({
        ...form,
        image: e.target.files[0],
      });
    }
  };

  return (
    <div className="flex flex-col h-full">

      {/* FORM */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-sm">

        {/* Category Name */}
        <div>
          <label>Category Name</label>
          <input name="name" className="input" placeholder="Category Name" onChange={handleChange} />
        </div>

        {/* Local Name */}
        <div>
          <label>Category Local Name</label>
          <input name="localName" className="input" placeholder="Category Local Name" onChange={handleChange} />
        </div>

        {/* Parent */}
        <div>
          <label>Parent Category</label>
          <select name="parent" className="input" onChange={handleChange}>
            <option value="">Select Parent Category</option>
            <option value="General">General</option>
          </select>
        </div>

        {/* Checkbox */}
        <div className="flex items-center gap-2 text-xs">
          <input
            type="checkbox"
            name="isOnline"
            onChange={handleChange}
          />
          List in Online Store
        </div>

        {/* IMAGE UPLOAD */}
        <div>
          <label>Image</label>

          <div className="border border-dashed border-gray-300 rounded-md p-6 flex flex-col items-center gap-3">

            <div className="text-3xl">☁️</div>

            <label className="btn-blue cursor-pointer">
              Upload
              <input
                type="file"
                hidden
                onChange={handleImage}
              />
            </label>

            <p className="text-red-500 text-xs">
              Image size should be below 250 KB!
            </p>
          </div>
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
  );
}