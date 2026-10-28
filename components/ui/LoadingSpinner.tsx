

type LoadingSpinnerProps = {
  message?: string;
};

export default function LoadingSpinner({
  message = "Loading...",
}: LoadingSpinnerProps) {
  return (
    <div
      className="flex min-h-40 flex-col items-center justify-center gap-3"
      role="status"
      aria-live="polite"
    >
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-blue-700" />

      <p className="text-sm font-medium text-slate-600">{message}</p>

      <span className="sr-only">Please wait</span>
    </div>
  );
}
