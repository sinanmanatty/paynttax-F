// components/common/Breadcrumb.tsx

export default function Breadcrumb() {
  return (
    <div className="flex items-center gap-2 text-sm text-gray-500">
      <span className="cursor-pointer">← Back</span>
      <span>/</span>
      <span>Billing</span>
    </div>
  );
}