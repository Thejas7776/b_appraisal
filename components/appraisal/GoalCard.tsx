
type GoalCardProps = {
  title: string;
  description?: string | null;
  targetValue?: string | number | null;
  achievedValue?: string | number | null;
  unit?: string | null;
  status: string;
};

export default function GoalCard({
  title,
  description,
  targetValue,
  achievedValue,
  unit,
  status,
}: GoalCardProps) {
  const target = Number(targetValue);
  const achieved = Number(achievedValue);

  const hasProgress =
    targetValue !== null &&
    targetValue !== undefined &&
    achievedValue !== null &&
    achievedValue !== undefined &&
    target > 0 &&
    Number.isFinite(target) &&
    Number.isFinite(achieved);

  const progress = hasProgress
    ? Math.min(100, Math.max(0, (achieved / target) * 100))
    : 0;

  const statusLabel = status
    .replaceAll("_", " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h3 className="font-semibold text-slate-900">{title}</h3>

        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
          {statusLabel}
        </span>
      </div>

      {description && (
        <p className="mt-2 text-sm text-slate-600">{description}</p>
      )}

      {hasProgress && (
        <div className="mt-5">
          <div className="mb-2 flex justify-between gap-3 text-sm">
            <span className="text-slate-600">Progress</span>
            <span className="font-medium text-slate-900">
              {achieved} / {target}
              {unit ? ` ${unit}` : ""}
            </span>
          </div>

          <div
            className="h-2 overflow-hidden rounded-full bg-slate-100"
            role="progressbar"
            aria-label={`${title} progress`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress)}
          >
            <div
              className="h-full rounded-full bg-blue-700 transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}
    </article>
  );
}

