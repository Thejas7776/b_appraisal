
type EmployeeCardProps = {
  fullName: string;
  employeeCode: string;
  email: string;
  role: string;
  teamName?: string | null;
};

export default function EmployeeCard({
  fullName,
  employeeCode,
  email,
  role,
  teamName,
}: EmployeeCardProps) {
  const initials = fullName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  const roleLabel = role
    .replaceAll("_", " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());

  return (
    <article className="flex items-start gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div
        aria-hidden="true"
        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-blue-100 text-sm font-bold text-blue-800"
      >
        {initials || "E"}
      </div>

      <div className="min-w-0 flex-1">
        <h3 className="truncate font-semibold text-slate-900">
          {fullName}
        </h3>

        <p className="mt-1 break-all text-sm text-slate-500">{email}</p>

        <div className="mt-3 flex flex-wrap gap-2">
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
            {employeeCode}
          </span>

          <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700">
            {roleLabel}
          </span>
        </div>

        {teamName && (
          <p className="mt-3 text-sm text-slate-600">
            Team: {teamName}
          </p>
        )}
      </div>
    </article>
  );
}
