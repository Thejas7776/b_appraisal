import { redirect } from "next/navigation";
import Link from "next/link";
import { createAdminClient } from "@/lib/supabase-admin";
import { getAuthenticatedProfile } from "@/lib/server-auth";

import DashboardLayout from "@/components/layout/DashboardLayout";
import DashboardPage from "@/components/layout/DashboardPage";
import StatCard from "@/components/dashboard/StatCard";
import SectionCard from "@/components/dashboard/SectionCard";
import StatusBadge from "@/components/dashboard/StatusBadge";

export default async function AdminPage() {
  const currentUser = await getAuthenticatedProfile();

  if (!currentUser) {
    redirect("/login");
  }

  if (
    currentUser.profile.role !== "admin" ||
    currentUser.profile.employment_status !== "active"
  ) {
    redirect("/login");
  }

  const admin = createAdminClient();

  const [
    employeeCount,
    teamCount,
    activeAppraisalCount,
    pendingReviewCount,
  ] = await Promise.all([
    admin
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "employee")
      .eq("employment_status", "active"),

    admin.from("teams").select("id", { count: "exact", head: true }),

    admin
      .from("appraisals")
      .select("id", { count: "exact", head: true })
      .in("status", [
        "draft",
        "self_assessment_submitted",
        "manager_review",
        "hr_review",
        "returned_for_changes",
      ]),

    admin
      .from("appraisals")
      .select("id", { count: "exact", head: true })
      .in("status", ["self_assessment_submitted", "hr_review"]),
  ]);

  const dashboardErrors = [
    employeeCount.error,
    teamCount.error,
    activeAppraisalCount.error,
    pendingReviewCount.error,
  ].filter(Boolean);

  if (dashboardErrors.length > 0) {
    console.error("Admin dashboard data loading errors:", dashboardErrors);
    throw new Error("Unable to load admin dashboard data.");
  }

  return (
    <DashboardLayout title="Admin Dashboard" role="admin">
      <DashboardPage
        title="Overview"
        description="Manage the employee appraisal system."
        actions={
          <Link
            href="/hr/employees/new"
            className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-800 sm:w-auto"
          >
            Add Company User
          </Link>
        }
      >
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Total Employees"
            value={String(employeeCount.count ?? 0)}
            description="Employee records"
          />

          <StatCard
            title="Teams"
            value={String(teamCount.count ?? 0)}
            description="Configured teams"
          />

          <StatCard
            title="Active Appraisals"
            value={String(activeAppraisalCount.count ?? 0)}
            description="Current appraisal cycle"
          />

          <StatCard
            title="Pending Reviews"
            value={String(pendingReviewCount.count ?? 0)}
            description="Awaiting review"
          />
        </div>

        <SectionCard
          title="System Status"
          description="Appraisal workflow status."
        >
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm text-slate-600">
              Supabase data connected
            </p>

            <StatusBadge status="active" />
          </div>

          <p className="mt-4 text-sm text-slate-500">
            Counts reflect current active employee and appraisal records.
          </p>
        </SectionCard>

        <div className="mt-6 flex justify-end">
          <Link
            href="/admin/tech-support"
            className="inline-flex min-h-10 items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            Tech Support
          </Link>
        </div>
      </DashboardPage>
    </DashboardLayout>
  );
}