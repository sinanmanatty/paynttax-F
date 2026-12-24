import { useState } from "react";
import toast from "react-hot-toast";

import RightDrawer from "../common/RightDrawer";
import ProductForm from "../creation/productForm";
import type { ProductFormPayload } from "../creation/productForm";
import { createProduct } from "../../services/creations/productService";

type CreateItemDrawerProps = {
  open: boolean;
  onClose: () => void;
  onCreated?: () => void;
  defaultItemType?: "service";
};

export default function CreateItemDrawer({
  open,
  onClose,
  onCreated,
  defaultItemType,
}: CreateItemDrawerProps) {
  const [formData, setFormData] = useState<ProductFormPayload | null>(null);
  const [saving, setSaving] = useState(false);
  const [formKey, setFormKey] = useState(0);

  const handleClose = () => {
    setFormData(null);
    setFormKey((key) => key + 1);
    onClose();
  };

  const handleCreate = async () => {
    if (!formData?.name?.trim()) {
      toast.error("Please enter item name");
      return;
    }

    setSaving(true);
    try {
      await createProduct(formData);
      toast.success("Item created");
      handleClose();
      onCreated?.();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Failed to create item");
    } finally {
      setSaving(false);
    }
  };

  return (
    <RightDrawer
      open={open}
      onClose={handleClose}
      title="Create Item"
      submitLabel={saving ? "CREATING..." : "CREATE"}
      submitDisabled={saving}
      onSubmit={handleCreate}
    >
      <ProductForm
        key={formKey}
        mode="create"
        initialData={null}
        setFormData={setFormData}
        defaultItemType={defaultItemType}
      />
    </RightDrawer>
  );
}
