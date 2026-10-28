
import Link from "next/link";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase-admin";
import { getAuthenticatedProfile } from "@/lib/server-auth";

import DashboardPage from "@/components/layout/DashboardPage";
import DashboardLayout from "@/components/layout/DashboardLayout";
import SectionCard from "@/components/dashboard/SectionCard";
import EmployeeForm from "@/components/employee/EmployeeForm";

export default async function NewEmployeePage() {
  const currentUser = await getAuthenticatedProfile();

  if (!currentUser) {
    redirect("/login");
  }

  if (
    !["admin", "hr"].includes(currentUser.profile.role) ||
    currentUser.profile.employment_status !== "active"
  ) {
    redirect("/login");
  }

  const admin = createAdminClient();
  let allowedTeamIds: string[] = [];

  if (currentUser.profile.role === "hr") {
    const { data: assignments, error: assignmentsError } = await admin
      .from("team_hr_assignments")
      .select("team_id")
      .eq("hr_id", currentUser.user.id);

    if (assignmentsError) {
      throw new Error(
        `Unable to load HR team assignments: ${assignmentsError.message}`
      );
    }

    allowedTeamIds = [
      ...new Set([
        ...(assignments ?? []).map((assignment) => assignment.team_id),
        ...(currentUser.profile.team_id ? [currentUser.profile.team_id] : []),
      ]),
    ];
  }

  const teamsQuery = admin
    .from("teams")
    .select("id, team_name")
    .order("team_name");

  const { data: teams, error: teamsError } =
    currentUser.profile.role === "admin"
      ? await teamsQuery
      : allowedTeamIds.length
        ? await teamsQuery.in("id", allowedTeamIds)
        : { data: [], error: null };

  if (teamsError) {
    throw new Error(`Unable to load teams: ${teamsError.message}`);
  }

  const managersQuery = admin
    .from("profiles")
    .select("id, full_name, team_id")
    .eq("role", "manager")
    .eq("employment_status", "active")
    .order("full_name");

  const { data: managers, error: managersError } =
    currentUser.profile.role === "admin"
      ? await managersQuery
      : allowedTeamIds.length
        ? await managersQuery.in("team_id", allowedTeamIds)
        : { data: [], error: null };

  if (managersError) {
    throw new Error(
      `Unable to load reporting managers: ${managersError.message}`
    );
  }

  return (
    <DashboardLayout title="Add Company User" role={currentUser.profile.role}>
      <DashboardPage
        title="Add Company User"
        description="Create an account, set its password, and assign the role and team."
        actions={
          <Link
            href={currentUser.profile.role === "admin" ? "/admin" : "/hr"}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 sm:w-auto"
          >
            Back to Dashboard
          </Link>
        }
      >
      <SectionCard
        title="Employee Information"
        description="Complete the required information below."
      >
        <EmployeeForm
          teams={teams ?? []}
          managers={managers ?? []}
          isAdmin={currentUser.profile.role === "admin"}
        />
      </SectionCard>
      </DashboardPage>
    </DashboardLayout>
  );
}
