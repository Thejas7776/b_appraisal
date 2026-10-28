import Link from "next/link";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase-admin";
import { getAuthenticatedProfile } from "@/lib/server-auth";

import DashboardPage from "@/components/layout/DashboardPage";
import DashboardLayout from "@/components/layout/DashboardLayout";
import StatCard from "@/components/dashboard/StatCard";
import EmptyState from "@/components/ui/EmptyState";
import ActionButton from "@/components/ui/ActionButton";
import SectionCard from "@/components/dashboard/SectionCard";
import CycleForm from "@/components/appraisal/CycleForm";
import HrReviewForm from "@/components/appraisal/HrReviewForm";
import StatusBadge from "@/components/dashboard/StatusBadge";
import GoalCard from "@/components/appraisal/GoalCard";
import ManagerAssignmentForm from "@/components/employee/ManagerAssignmentForm";

export default async function HRPage() {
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
  let teamIds: string[] = [];

  if (currentUser.profile.role === "admin") {
    const { data: teams, error: teamsError } = await admin
      .from("teams")
      .select("id");

    if (teamsError) {
      throw new Error(`Unable to load teams: ${teamsError.message}`);
    }

    teamIds = (teams ?? []).map((team) => team.id);
  } else {
    const { data: assignments, error: assignmentsError } = await admin
      .from("team_hr_assignments")
      .select("team_id")
      .eq("hr_id", currentUser.user.id);

    if (assignmentsError) {
      throw new Error(
        `Unable to load HR team assignments: ${assignmentsError.message}`
      );
    }

    teamIds = [
      ...new Set([
        ...(assignments ?? []).map((assignment) => assignment.team_id),
        ...(currentUser.profile.team_id ? [currentUser.profile.team_id] : []),
      ]),
    ];
  }

  const employeeQuery = admin
    .from("profiles")
    .select("id, full_name, employee_code, team_id, manager_id")
    .eq("role", "employee")
    .eq("employment_status", "active");

  const { data: employees, error: employeesError } =
    currentUser.profile.role === "admin"
      ? await employeeQuery
      : teamIds.length
        ? await employeeQuery.in("team_id", teamIds)
        : { data: [], error: null };

  if (employeesError) {
    throw new Error(`Unable to load assigned employees: ${employeesError.message}`);
  }

  const managersQuery = admin
    .from("profiles")
    .select("id, full_name, team_id")
    .eq("role", "manager")
    .eq("employment_status", "active");

  const { data: managers, error: managersError } =
    currentUser.profile.role === "admin"
      ? await managersQuery
      : teamIds.length
        ? await managersQuery.in("team_id", teamIds)
        : { data: [], error: null };

  if (managersError) {
    throw new Error(`Unable to load active managers: ${managersError.message}`);
  }

  const employeeIds = (employees ?? []).map((employee) => employee.id);
  const appraisalQuery = admin
    .from("appraisals")
    .select(
      "id, employee_id, cycle_id, self_assessment, status, submitted_at, manager_comments, overall_rating"
    )
    .eq("status", "hr_review")
    .order("submitted_at", { ascending: true });

  const { data: pendingAppraisals, error: pendingError } =
    currentUser.profile.role === "admin"
      ? await appraisalQuery
      : employeeIds.length
        ? await appraisalQuery.in("employee_id", employeeIds)
        : { data: [], error: null };

  if (pendingError) {
    throw new Error(`Unable to load HR review queue: ${pendingError.message}`);
  }

  const approvedQuery = admin
    .from("appraisals")
    .select("id", { count: "exact", head: true })
    .eq("status", "approved");

  const { count: approvedCount, error: approvedError } =
    currentUser.profile.role === "admin"
      ? await approvedQuery
      : employeeIds.length
        ? await approvedQuery.in("employee_id", employeeIds)
        : { count: 0, error: null };

  if (approvedError) {
    throw new Error(`Unable to load completed appraisals: ${approvedError.message}`);
  }

  const cycleIds = [
    ...new Set((pendingAppraisals ?? []).map((appraisal) => appraisal.cycle_id)),
  ];
  const pendingIds = (pendingAppraisals ?? []).map((appraisal) => appraisal.id);
  const [cyclesResult, historyResult, goalsResult] = await Promise.all([
    cycleIds.length
      ? admin
          .from("appraisal_cycles")
          .select("id, cycle_name")
          .in("id", cycleIds)
      : Promise.resolve({ data: [], error: null }),
    (pendingAppraisals ?? []).length
      ? admin
          .from("appraisal_feedback")
          .select("appraisal_id, feedback")
          .in(
            "appraisal_id",
            (pendingAppraisals ?? []).map((appraisal) => appraisal.id)
          )
          .eq("reviewer_role", "manager")
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [], error: null }),
    pendingIds.length
      ? admin
          .from("goals")
          .select(
            "id, appraisal_id, goal_title, goal_description, target_value, achieved_value, measurement_unit, status"
          )
          .in("appraisal_id", pendingIds)
          .order("created_at")
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (cyclesResult.error) {
    throw new Error(`Unable to load review cycles: ${cyclesResult.error.message}`);
  }

  if (historyResult.error) {
    throw new Error(`Unable to load manager feedback: ${historyResult.error.message}`);
  }

  if (goalsResult.error) {
    throw new Error(`Unable to load appraisal goals: ${goalsResult.error.message}`);
  }

  const cycleById = new Map(
    (cyclesResult.data ?? []).map((cycle) => [cycle.id, cycle.cycle_name])
  );
  const managerFeedbackByAppraisal = new Map<string, string>();

  for (const item of historyResult.data ?? []) {
    if (!managerFeedbackByAppraisal.has(item.appraisal_id)) {
      managerFeedbackByAppraisal.set(item.appraisal_id, item.feedback);
    }
  }

  return (
    <DashboardLayout title="HR Dashboard" role={currentUser.profile.role}>
      <DashboardPage
        title="HR Overview"
        description="Manage appraisal cycles, employees, and final appraisal reviews."
        actions={
          <Link href="/hr/employees/new" className="block w-full sm:w-auto">
            <ActionButton fullWidthOnMobile>+ Add User</ActionButton>
          </Link>
        }
      >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 sm:gap-5">
        <StatCard
          title="Assigned Employees"
          value={String(employees?.length ?? 0)}
          description="Active employees in your assigned teams"
        />
        <StatCard
          title="Pending Reviews"
          value={String(pendingAppraisals?.length ?? 0)}
          description="Appraisals awaiting HR decision"
        />
        <StatCard
          title="Completed Reviews"
          value={String(approvedCount ?? 0)}
          description="Appraisals approved"
        />
      </div>

      <SectionCard
        title="Create Appraisal Cycle"
        description="A cycle is assigned to all active employees and starts in draft status."
      >
        <CycleForm />
      </SectionCard>

      <SectionCard
        title="Employee reporting lines"
        description="Assign each active employee an active manager in the same team before creating a cycle."
      >
        {employees?.length ? (
          <div className="space-y-4">
            {employees.map((employee) => (
              <div
                key={employee.id}
                className="grid gap-3 rounded-lg border border-slate-200 p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] sm:items-center"
              >
                <div>
                  <p className="font-semibold text-slate-900">
                    {employee.full_name}
                  </p>
                  <p className="text-sm text-slate-600">
                    {employee.employee_code}
                  </p>
                </div>
                <ManagerAssignmentForm
                  employeeId={employee.id}
                  currentManagerId={employee.manager_id}
                  managers={(managers ?? [])
                    .filter((manager) => manager.team_id === employee.team_id)
                    .map(({ id, full_name }) => ({ id, full_name }))}
                />
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            title="No active employees"
            description="Active employees in your assigned teams will appear here."
          />
        )}
      </SectionCard>

      <section className="min-w-0 space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <div>
          <h2 className="text-lg font-semibold text-slate-950 sm:text-xl">
            Appraisals awaiting HR review
          </h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">
            Review manager feedback and record a final decision.
          </p>
        </div>

        {pendingAppraisals?.length ? (
          pendingAppraisals.map((appraisal) => {
            const employee = employees?.find(
              (item) => item.id === appraisal.employee_id
            );

            return (
              <article
                key={appraisal.id}
                className="rounded-xl border border-slate-200 p-4 sm:p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-slate-900">
                      {employee?.full_name ?? "Employee"}
                    </h3>
                    <p className="mt-1 text-sm text-slate-600">
                      {employee?.employee_code ?? ""} ·{" "}
                      {cycleById.get(appraisal.cycle_id) ?? "Appraisal cycle"}
                    </p>
                  </div>
                  <StatusBadge status={appraisal.status} />
                </div>

                <div className="mt-4 grid gap-4 lg:grid-cols-2">
                  <div className="rounded-lg bg-slate-50 p-4">
                    <h4 className="text-sm font-semibold text-slate-800">
                      Employee self-assessment
                    </h4>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                      {appraisal.self_assessment || "No self-assessment provided."}
                    </p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-4">
                    <h4 className="text-sm font-semibold text-slate-800">
                      Manager review
                    </h4>
                    <p className="mt-2 text-sm text-slate-700">
                      Rating: {appraisal.overall_rating ?? "Not rated"} / 5
                    </p>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                      {managerFeedbackByAppraisal.get(appraisal.id) ??
                        appraisal.manager_comments ??
                        "No manager feedback provided."}
                    </p>
                  </div>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {goalsResult.data
                    ?.filter((goal) => goal.appraisal_id === appraisal.id)
                    .map((goal) => (
                      <GoalCard
                        key={goal.id}
                        title={goal.goal_title}
                        description={goal.goal_description}
                        targetValue={goal.target_value}
                        achievedValue={goal.achieved_value}
                        unit={goal.measurement_unit}
                        status={goal.status}
                      />
                    ))}
                </div>
                <HrReviewForm appraisalId={appraisal.id} />
              </article>
            );
          })
        ) : (
          <EmptyState
            title="No appraisals awaiting HR review"
            description="Manager-approved appraisals from your assigned teams will appear here."
          />
        )}
      </section>
      </DashboardPage>
    </DashboardLayout>
  );
}
