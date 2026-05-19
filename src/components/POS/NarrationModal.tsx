import { useState } from "react";
import CommonModal from "./CommonModal";

interface NarrationModalProps {
  open: boolean;
  onClose: () => void;
  onDone: (text: string) => void;
  initialValue?: string;
  onSave?: (value: string) => void;

}

export function NarrationModal({
  open,
  onClose,
  onDone,
  initialValue = "",
  onSave,
}: NarrationModalProps) {
  const [text, setText] = useState(initialValue);

  const handleDone = () => {

    onDone(text);

    onSave?.(text);

    onClose();

  };
  return (
    <CommonModal open={open} onClose={onClose} title="Narration">
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Write your narration here..."
        rows={5}
        className="w-full border border-gray-200 rounded px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-teal-500 resize-none"
      />
      <div className="flex justify-end mt-3">
        <button
          onClick={handleDone}
          className="px-6 py-1.5 bg-blue-600 text-white text-sm rounded hover:bg-blue-700 transition"
        >
          Done
        </button>
      </div>
    </CommonModal>
  );
}