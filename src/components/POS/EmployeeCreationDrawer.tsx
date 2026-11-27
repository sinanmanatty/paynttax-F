import { useState } from "react";
import RightDrawer from "../common/RightDrawer";
import EmployeeForm from "../creation/employeeForm";
import { createEmployee } from "../../services/creations/employeeService";
import { apiErrorMessage } from "../../utils/apiError";

type EmployeeOption = {
  id: number;
  name: string;
};

type Props = {
  open: boolean;
  onClose: () => void;
  onCreated: (employee: EmployeeOption) => void;
};

export default function EmployeeCreationDrawer({
  open,
  onClose,
  onCreated,
}: Props) {
  const [formData, setFormData] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [formKey, setFormKey] = useState(0);

  const handleClose = () => {
    setFormData(null);
    setFormKey((key) => key + 1);
    onClose();
  };

  const handleSubmit = async () => {
    if (!formData || saving) return;
    if (!formData.name?.trim()) {
      alert("Employee name is required.");
      return;
    }

    const payload = {
      code: formData?.code || "",
      name: formData?.name || "",
      local_name: formData?.local_name || "",
      mobile: formData?.mobile || "",
      email: formData?.email || "",
      address: formData?.address || "",
    };

    setSaving(true);
    try {
      const res = await createEmployee(payload);
      const newId = res?.data?.data?.id ?? res?.data?.id;

      handleClose();

      if (newId) {
        onCreated({
          id: newId,
          name: payload.name || `Employee #${newId}`,
        });
      }
    } catch (err: any) {
      alert(apiErrorMessage(err, "Failed to create employee"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <RightDrawer
      open={open}
      onClose={handleClose}
      title="Create Employee"
      submitLabel={saving ? "CREATING..." : "CREATE"}
      onSubmit={handleSubmit}
      submitDisabled={saving}
    >
      <EmployeeForm
        key={formKey}
        mode="create"
        setFormData={setFormData}
      />
    </RightDrawer>
  );
}
