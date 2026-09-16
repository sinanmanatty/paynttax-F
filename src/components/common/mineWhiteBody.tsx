type Props = {
  children: React.ReactNode;
  fillHeight?: boolean;
};

const mineWhiteBody = ({ children, fillHeight = false }: Props) => {
  return (
    <div className={fillHeight ? "flex min-h-0 min-w-0 flex-1 flex-col" : "min-w-0"}>
      <div className={`min-w-0 rounded-xl bg-white shadow print:min-h-0 print:rounded-none print:shadow-none ${fillHeight ? "flex min-h-0 flex-1 flex-col" : "min-h-[calc(100vh-100px)]"}`}>
        {children}
      </div>
    </div>
  );
};

export default mineWhiteBody;
