
import type { ReactNode } from "react";

type SectionCardProps = {
  title: string;
  description?: string;
  children: ReactNode;
};

export default function SectionCard({
  title,
  description,
  children,
}: SectionCardProps) {
  return (
    <section className="group min-w-0 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition duration-300 hover:border-blue-200 hover:shadow-lg sm:p-6 lg:p-7">
      <div className="mb-5">
        <h2 className="text-lg font-bold tracking-tight text-slate-950 sm:text-xl">
          {title}
        </h2>

        {description && (
          <p className="mt-2 text-sm leading-6 text-slate-500">
            {description}
          </p>
        )}

        <div className="mt-3 h-1 w-10 rounded-full bg-blue-700 transition-all duration-300 group-hover:w-16" />
      </div>

      <div className="min-w-0">{children}</div>
    </section>
  );
}
