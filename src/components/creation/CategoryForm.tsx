import { useEffect, useState } from "react";
import { getParentCategories } from "../../services/creations/categoryService";
import { getResponseList } from "../../utils/apiResponse";
import Select from "react-select";
import AppSelect from "../common/Select";

interface CategoryFormProps {
  mode?: "create" | "edit";
  initialData?: any;
  setFormData?: (data: any) => void;
  onSuccess?: () => void; // ✅ added
}

export default function CategoryForm({
  mode = "create",
  initialData,
  setFormData,
}: CategoryFormProps) {
  const [form, setForm] = useState({
    name: "",
    local_name: "",
    parent_category: "",
    image: "",
    is_online: false,
    // "" -> General (unchanged behavior). "electronics" -> Product
    // Create/Edit shows the Electronics Details section for products in
    // this category. See productForm.tsx.
    category_type: "",
  });
  const [parentCategories, setParentCategories] = useState<any[]>([]);
  const parentOptions = parentCategories.map((c: any) => ({
    value: c.name,
    label: c.name,
  }));

  useEffect(() => {
    getParentCategories()
      .then((res) => setParentCategories(getResponseList(res)))
      .catch(console.log);
  }, []);

  useEffect(() => {
    if (mode === "edit" && initialData) {
      setForm({
        name: initialData.name ?? "",
        local_name: initialData.local_name ?? "",
        parent_category: initialData.parent_category ?? "",
        image: initialData.image ?? "",
        is_online: initialData.is_online ?? false,
        category_type: initialData.category_type ?? "",
      });
    }
  }, [mode, initialData]);

  useEffect(() => {
    setFormData?.(form);
  }, [form, setFormData]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    const isCheckbox = e.target instanceof HTMLInputElement && e.target.type === "checkbox";
    setForm((prev) => ({
      ...prev,
      [name]: isCheckbox ? (e.target as HTMLInputElement).checked : value,
    }));
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-sm">
        <div>
          <label className="label">Category Name</label>
          <input
            name="name"
            className="input"
            placeholder="Category Name"
            value={form.name}
            onChange={handleChange}
          />
        </div>
        <div>
          <label className="label">Category Local Name</label>
          <input
            name="local_name"
            className="input"
            placeholder="Category Local Name"
            value={form.local_name}
            onChange={handleChange}
          />
        </div>
        <div>
          <label className="label">Parent Category</label>
          <Select
            options={parentOptions}
            placeholder="Select Parent Category"
            isSearchable
            isClearable
            value={
              parentOptions.find((o) => o.value === form.parent_category) ||
              null
            }
            onChange={(selected) =>
              setForm((prev) => ({
                ...prev,
                parent_category: selected?.value || "",
              }))
            }
          />
        </div>
        <div>
          <label className="label">Image URL</label>
          <input
            name="image"
            className="input"
            placeholder="Image URL"
            value={form.image}
            onChange={handleChange}
          />
        </div>
        <div>
          <label className="label">Category Type</label>
          <AppSelect
            name="category_type"
            className="input"
            value={form.category_type}
            onChange={handleChange}
          >
            <option value="">General</option>
            <option value="electronics">Electronics</option>
          </AppSelect>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <input
            type="checkbox"
            name="is_online"
            checked={form.is_online}
            onChange={handleChange}
          />
          List in Online Store
        </div>
      </div>
    </div>
  );
}
