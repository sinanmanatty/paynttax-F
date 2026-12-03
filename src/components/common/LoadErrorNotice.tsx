type Props = {
  message: string;
  onRetry?: () => void;
  retrying?: boolean;
  className?: string;
};

// A failed load, shown in place of the data so it never looks like an empty
// list. `message` should come from utils/apiError.ts (always a string).
export default function LoadErrorNotice({ message, onRetry, retrying = false, className = "" }: Props) {
  return (
    <div
      role="alert"
      className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 ${className}`}
    >
      <span>{message}</span>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          disabled={retrying}
          className="rounded-md border border-red-300 bg-white px-3 py-1 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-60"
        >
          {retrying ? "Retrying..." : "Retry"}
        </button>
      )}
    </div>
  );
}
