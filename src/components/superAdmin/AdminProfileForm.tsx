import { useState, useEffect } from "react";
import AdminForm from "./AdminForm";

type Props = {
  initialData?: any;
  // Called with the form data on every change; ProfileDrawer reads it on save.
  onChange?: (data: any) => void;
};

export default function AdminProfileForm({ initialData, onChange }: Props) {
  const [formData, setFormData] = useState<any>(null);

  useEffect(() => {
    onChange?.(formData);
  }, [formData, onChange]);

  return (
    <AdminForm
      mode="edit"
      isSelfProfile={true}
      initialData={initialData}
      setFormData={setFormData}
    />
  );
}
