import { useState, useEffect } from "react";
import AdminForm from "./AdminForm";

type Props = {
  initialData?: any;
};

export default function AdminProfileForm({ initialData }: Props) {

  const [formData, setFormData] = useState<any>(null);

  // Register submit function on window so ProfileDrawer can call it
  useEffect(() => {
    (window as any).companyProfileSubmit = () => formData;
    return () => {
      delete (window as any).companyProfileSubmit;
    };
  }, [formData]);

  return (
    <AdminForm
      mode="edit"
      isSelfProfile={true}
      initialData={initialData}
      setFormData={setFormData}
    />
  );
}