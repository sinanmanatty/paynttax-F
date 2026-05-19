// components/billing/SummaryButtons.tsx

interface Props {
  buttons: string[];
}

export default function SummaryButtons({
  buttons,
}: Props) {

  return (
    <div className="flex gap-2 mt-1">

      {buttons.includes("draft") && (
        <button className="btn-orange w-full">
          Save to Draft
        </button>
      )}

      {buttons.includes("submit") && (
        <button className="bg-[#0146AD] text-white rounded-lg w-full py-2">
          Submit
        </button>
      )}

    </div>
  );
}