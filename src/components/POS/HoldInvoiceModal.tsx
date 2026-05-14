import { useState } from "react";
import CommonModal from "./CommonModal";

interface Props {
  open: boolean;
  onClose: () => void;
  onDone: (description: string) => void;
}

export default function HoldInvoiceModal({
  open,
  onClose,
  onDone,
}: Props) {

  const [description, setDescription] =
    useState("Cash Sale");

  const handleDone = () => {
    onDone(description);
    onClose();
  };

  return (
    <CommonModal
      open={open}
      onClose={onClose}
      title="Hold Invoice"
      width="max-w-lg"
    >

      <div className="space-y-4">

        {/* LABEL */}
        <div>

          <p className="text-sm font-medium mb-2">
            Hold Description
          </p>

          <input
            value={description}
            onChange={(e) =>
              setDescription(e.target.value)
            }
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
          />

        </div>

        {/* FOOTER */}
        <div className="flex justify-end gap-3 pt-3 border-t">

          <button
            onClick={onClose}
            className="bg-red-500 text-white px-6 py-2 rounded-lg"
          >
            Cancel
          </button>

          <button
            onClick={handleDone}
            className="bg-blue-600 text-white px-8 py-2 rounded-lg"
          >
            Done
          </button>

        </div>

      </div>

    </CommonModal>
  );
}