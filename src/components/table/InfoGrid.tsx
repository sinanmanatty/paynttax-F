export function InfoGrid({ items }: any) {
  return (
    <div className="grid grid-cols-4 gap-4 text-xs">
      {items?.map((item: any, i: number) => (
        <div key={i}>
          <p className="text-gray-400">{item.label}</p>
          <p className="font-medium">{item.value}</p>
        </div>
      ))}
    </div>
  );
}
