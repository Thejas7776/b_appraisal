
type StatusBadgeProps = {
  status: string;
};

const statusStyles: Record<string, string> = {
  approved: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  completed: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  active: "bg-blue-50 text-blue-700 ring-blue-600/20",
  draft: "bg-slate-100 text-slate-600 ring-slate-500/20",
  pending: "bg-amber-50 text-amber-700 ring-amber-600/20",
  under_review: "bg-amber-50 text-amber-700 ring-amber-600/20",
  manager_review: "bg-violet-50 text-violet-700 ring-violet-600/20",
  hr_review: "bg-indigo-50 text-indigo-700 ring-indigo-600/20",
  self_assessment_submitted:
    "bg-cyan-50 text-cyan-700 ring-cyan-600/20",
  rejected: "bg-red-50 text-red-700 ring-red-600/20",
  cancelled: "bg-red-50 text-red-700 ring-red-600/20",
  returned_for_changes: "bg-orange-50 text-orange-700 ring-orange-600/20",
};

export default function StatusBadge({ status }: StatusBadgeProps) {
  const normalizedStatus = status.toLowerCase();
  const styles =
    statusStyles[normalizedStatus] ??
    "bg-slate-100 text-slate-700 ring-slate-500/20";

  const label = normalizedStatus
    .replaceAll("_", " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());

  return (
    <span
      className={`inline-flex max-w-full items-center rounded-full px-3 py-1 text-xs font-semibold leading-5 ring-1 ring-inset ${styles}`}
    >
      <span className="mr-2 h-1.5 w-1.5 shrink-0 rounded-full bg-current" />
      <span className="break-words">{label}</span>
    </span>
  );
}
