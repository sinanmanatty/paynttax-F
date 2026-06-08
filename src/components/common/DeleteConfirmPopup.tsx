type Props = {

    open: boolean;

    title?: string;

    message?: string;

    onClose: () => void;

    onConfirm: () => void;
};

export default function DeleteConfirmPopup({

    open,

    title = "Delete",

    message = "Are you sure?",

    onClose,

    onConfirm

}: Props) {

    if (!open) return null;

    return (

        <div className="
            fixed inset-0
            bg-black/40
            flex items-center
            justify-center
            z-50
        ">

            <div className="
                bg-white
                rounded-xl
                w-[350px]
                p-5
                space-y-4
            ">

                <h2 className="text-lg font-semibold">
                    {title}
                </h2>

                <p className="text-sm text-gray-500">
                    {message}
                </p>

                <div className="
                    flex justify-end
                    gap-3
                ">

                    <button
                        onClick={onClose}
                        className="
                            px-4 py-2
                            border rounded-lg
                        "
                    >
                        Cancel
                    </button>

                    <button
                        onClick={onConfirm}
                        className="
                            px-4 py-2
                            bg-red-500
                            text-white
                            rounded-lg
                        "
                    >
                        Yes
                    </button>

                </div>

            </div>

        </div>
    );
}