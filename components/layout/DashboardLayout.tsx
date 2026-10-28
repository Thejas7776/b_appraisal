import type { ReactNode } from "react";
import Link from "next/link";
import DashboardNav from "@/components/layout/DashboardNav";
import SignOutButton from "@/components/auth/SignOutButton";

type DashboardRole = "admin" | "hr" | "manager" | "employee";

const navigation: Record<
  DashboardRole,
  { label: string; href: string }[]
> = {
  admin: [
    { label: "Admin overview", href: "/admin" },
    { label: "Add company user", href: "/hr/employees/new" },
    { label: "HR dashboard", href: "/hr" },
  ],
  hr: [
    { label: "HR overview", href: "/hr" },
    { label: "Add user", href: "/hr/employees/new" },
  ],
  manager: [{ label: "Team overview", href: "/manager" }],
  employee: [{ label: "My dashboard", href: "/employee" }],
};

export default function DashboardLayout({
  title,
  role,
  children,
}: {
  title: string;
  role: DashboardRole;
  children: ReactNode;
}) {
  return (
    <main className="min-h-screen bg-slate-50" aria-label={title}>
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div className="flex items-center justify-between gap-4">
            <Link
              href="/"
              className="text-lg font-bold tracking-tight text-blue-950"
            >
              Blanco Appraisals
            </Link>
            <SignOutButton />
          </div>
          <DashboardNav items={navigation[role]} />
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {children}
      </div>
    </main>
  );
}
