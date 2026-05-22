type Props = {
  message: string;
  type?: "success" | "error";
};

export default function Toast({
  message,
  type = "success",
}: Props) {

  return (

    <div
      className={`
        fixed
        top-5
        right-5
        z-[9999]
        animate-slideInRight
        px-5
        py-3
        rounded-xl
        shadow-2xl
        text-white
        min-w-[280px]
        flex
        items-center
        gap-3
        ${
          type === "success"
            ? "bg-green-600"
            : "bg-red-500"
        }
      `}
    >

      {/* ICON */}
      <div
        className="
          w-7
          h-7
          rounded-full
          bg-white/20
          flex
          items-center
          justify-center
          text-sm
          font-bold
        "
      >

        {
          type === "success"
            ? "✓"
            : "!"
        }

      </div>

      {/* MESSAGE */}
      <p className="text-sm font-medium">

        {message}

      </p>

    </div>
  );
}