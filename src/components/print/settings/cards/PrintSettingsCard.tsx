type Props = {
  title: string;
  description?: string;
  children: React.ReactNode;
  divided?: boolean;
};

// One card per settings category (Receipt Setup, Header, Customer, ...) —
// not one card per field. White background, thin neutral border, compact
// padding, no shadow, no colored edge.
export default function PrintSettingsCard({
  title,
  description,
  children,
  divided = true,
}: Props) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-5">
      <div className="mb-2">
        <h3 className="text-[12px] font-bold uppercase tracking-wide text-slate-500">
          {title}
        </h3>
        {description && (
          <p className="mt-0.5 text-[12px] text-slate-400">{description}</p>
        )}
      </div>
      <div className={divided ? "divide-y divide-gray-100" : undefined}>
        {children}
      </div>
    </div>
  );
}
