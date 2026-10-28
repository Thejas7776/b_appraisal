
type StatCardProps = {
  title: string;
  value: string | number;
  description?: string;
};

export default function StatCard({
  title,
  value,
  description,
}: StatCardProps) {
  return (
    <article className="group min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition duration-200 hover:border-blue-200 hover:shadow-md sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="break-words text-sm font-medium leading-5 text-slate-500">
            {title}
          </p>

          <p className="mt-3 break-words text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
            {value}
          </p>
        </div>

        <span
          aria-hidden="true"
          className="h-9 w-1 shrink-0 rounded-full bg-blue-700 sm:h-10"
        />
      </div>

      {description && (
        <p className="mt-3 break-words text-xs leading-5 text-slate-500 sm:text-sm">
          {description}
        </p>
      )}
    </article>
  );
}
