
import type { ReactNode } from "react";

type DashboardPageProps = {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
};

export default function DashboardPage({
  title,
  description,
  actions,
  children,
}: DashboardPageProps) {
  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl lg:text-4xl">
            {title}
          </h1>

          {description && (
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base sm:leading-7">
              {description}
            </p>
          )}
        </div>

        {actions && (
          <div className="flex w-full flex-wrap gap-3 sm:w-auto sm:shrink-0">
            {actions}
          </div>
        )}
      </div>

      <div className="space-y-6 sm:space-y-8">{children}</div>
    </div>
  );
}
