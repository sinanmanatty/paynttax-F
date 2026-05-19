// components/billing/SummaryRows.tsx

interface RowProps {
  rows: {
    label: string;
    value: string;
    className?: string;
  }[];
}

export default function SummaryRows({
  rows,
}: RowProps) {

  return (
    <>
      {rows.map((row, index) => (
        <div
          key={index}
          className={`flex justify-between ${row.className || ""}`}
        >
          <span>{row.label}</span>
          <span>{row.value}</span>
        </div>
      ))}
    </>
  );
}