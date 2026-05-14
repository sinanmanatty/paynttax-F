import CommonModal from "./CommonModal";

type HoldItem = {
  id: number;
  invoiceNo: number;
  customerName: string;
};

type Props = {
  open: boolean;
  onClose: () => void;

  onRecall: (item: HoldItem) => void;
  onDelete: (item: HoldItem) => void;
};

export function RecallHoldModal({
  open,
  onClose,
  onRecall,
  onDelete,
}: Props) {

  const holds: HoldItem[] = [
    {
      id: 1,
      invoiceNo: 2,
      customerName: "Cash Sale",
    },
    {
      id: 2,
      invoiceNo: 3,
      customerName: "Cash Sale",
    },
  ];

  return (
    <CommonModal
      open={open}
      onClose={onClose}
      title="Hold List"
      width="max-w-3xl"
    >

      {/* DATE FILTERS */}
      <div className="grid grid-cols-2 gap-3 mb-4">

        <input
          type="date"
          className="border border-gray-300 rounded-lg px-3 py-2"
        />

        <input
          type="date"
          className="border border-gray-300 rounded-lg px-3 py-2"
        />

      </div>

      {/* HOLD LIST */}
      <div className="space-y-3 min-h-[250px]">

        {holds.map((hold) => (

          <div
            key={hold.id}
            className="flex gap-3"
          >

            {/* INFO */}
            <div className="flex-1 border border-gray-300 rounded-lg px-4 py-3 text-lg">
              {hold.invoiceNo} - {hold.customerName}
            </div>

            {/* RECALL */}
            <button
              onClick={() => onRecall(hold)}
              className="bg-blue-500 text-white px-6 rounded-lg"
            >
              Recall
            </button>

            {/* DELETE */}
            <button
              onClick={() => onDelete(hold)}
              className="bg-red-500 text-white px-6 rounded-lg"
            >
              Delete
            </button>

          </div>

        ))}

      </div>

      {/* FOOTER */}
      <div className="flex justify-end mt-6">

        <button
          onClick={onClose}
          className="bg-red-500 text-white px-6 py-2 rounded-lg"
        >
          Close
        </button>

      </div>

    </CommonModal>
  );
}