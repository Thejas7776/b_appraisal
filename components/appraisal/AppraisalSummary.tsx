
type AppraisalSummaryProps = {
  employeeName: string;
  cycleName: string;
  status: string;
  rating?: number | null;
  submittedAt?: string | null;
};

export default function AppraisalSummary({
  employeeName,
  cycleName,
  status,
  rating,
  submittedAt,
}: AppraisalSummaryProps) {
  const statusLabel = status
    .replaceAll("_", " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());

  const validRating =
    typeof rating === "number" &&
    Number.isFinite(rating) &&
    rating >= 1 &&
    rating <= 5;

  const formattedDate = submittedAt
    ? new Date(submittedAt).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : null;

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h3 className="text-lg font-semibold text-slate-900">
            {employeeName}
          </h3>

          <p className="mt-1 text-sm text-slate-500">{cycleName}</p>
        </div>

        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
          {statusLabel}
        </span>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Overall Rating
          </p>

          <p className="mt-1 text-xl font-bold text-slate-900">
            {validRating ? `${rating} / 5` : "Not rated"}
          </p>
        </div>

        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Submitted
          </p>

          <p className="mt-1 text-sm font-medium text-slate-900">
            {formattedDate ?? "Not submitted"}
          </p>
        </div>
      </div>
    </article>
  );
}
