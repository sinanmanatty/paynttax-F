/** Device identity under an item name on every bill layout; nothing for ordinary goods. */
export default function UnitLines({ item, className = "" }: { item: object; className?: string }) {
  const lines = (item as { unitLines?: string[] }).unitLines;
  if (!lines?.length) return null;
  return (
    <>
      {lines.map((line) => (
        <div key={line} data-unit-line className={`break-words ${className}`}>{line}</div>
      ))}
    </>
  );
}
