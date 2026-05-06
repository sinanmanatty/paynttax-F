type ActionItem =
  | string
  | {
      title: string;
      icon?: any;
      color?: string;
    };

type Props = {
  actions: ActionItem[];
  onClick: (action: string) => void;
};

const DashboardActions = ({
  actions,
  onClick,
}: Props) => {
  return (
    <div className="grid grid-cols-2 md:grid-cols-7 xl:grid-cols-8 py-3 gap-3">
      {actions.map((item, index) => {
        // ✅ SUPPORT STRING + OBJECT
        const isObject = typeof item === "object";

        const title = isObject ? item.title : item;

        const Icon = isObject ? item.icon : null;

        const color = isObject
          ? item.color || "bg-[#0146AD]"
          : "bg-[#0146AD]";

        return (
          <button
            key={title + index}
            onClick={() => onClick(title)}
            className={`${color} text-sm text-white h-10 rounded-xl shadow-md hover:opacity-90 transition-all flex  items-center justify-center gap-1`}
          >
            {/* ICON */}
            {Icon && <Icon size={18} />}

            {/* TITLE */}
            <span>{title}</span>
          </button>
        );
      })}
    </div>
  );
};

export default DashboardActions;