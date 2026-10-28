
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type NavItem = {
  label: string;
  href: string;
};

type DashboardNavProps = {
  items: NavItem[];
};

export default function DashboardNav({ items }: DashboardNavProps) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Dashboard navigation"
      className="border-b border-slate-200 bg-white"
    >
      <div className="flex gap-2 overflow-x-auto px-4 py-3 sm:flex-wrap sm:px-6">
        {items.map((item) => {
          const active = pathname === item.href;

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`min-h-11 shrink-0 rounded-xl px-4 py-3 text-sm font-semibold transition ${
                active
                  ? "bg-blue-950 text-white"
                  : "text-slate-600 hover:bg-blue-50 hover:text-blue-950"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
