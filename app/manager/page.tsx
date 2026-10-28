import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase-admin";
import { getAuthenticatedProfile } from "@/lib/server-auth";

import DashboardPage from "@/components/layout/DashboardPage";
import DashboardLayout from "@/components/layout/DashboardLayout";
import StatCard from "@/components/dashboard/StatCard";
import EmptyState from "@/components/ui/EmptyState";
import StatusBadge from "@/components/dashboard/StatusBadge";
import ManagerReviewForm from "@/components/appraisal/ManagerReviewForm";
import GoalCard from "@/components/appraisal/GoalCard";

export default async function ManagerPage() {
  const currentUser = await getAuthenticatedProfile();

  if (!currentUser) {
    redirect("/login");
  }

  if (
    currentUser.profile.role !== "manager" ||
    currentUser.profile.employment_status !== "active"
  ) {
    redirect("/login");
  }

  const admin = createAdminClient();
  const { data: reports, error: reportsError } = await admin
    .from("profiles")
    .select("id")
    .eq("manager_id", currentUser.user.id)
    .eq("employment_status", "active");

  if (reportsError) {
    throw new Error(`Unable to load direct reports: ${reportsError.message}`);
  }

  const { data: appraisals, error: appraisalsError } = await admin
    .from("appraisals")
    .select(
      "id, employee_id, cycle_id, self_assessment, status, submitted_at, manager_comments, overall_rating"
    )
    .eq("manager_id", currentUser.user.id)
    .in("status", ["self_assessment_submitted", "manager_review"])
    .order("submitted_at", { ascending: true });

  if (appraisalsError) {
    throw new Error(`Unable to load assigned appraisals: ${appraisalsError.message}`);
  }

  const { count: reviewedCount, error: reviewedError } = await admin
    .from("appraisals")
    .select("id", { count: "exact", head: true })
    .eq("manager_id", currentUser.user.id)
    .in("status", ["hr_review", "approved", "returned_for_changes"]);

  if (reviewedError) {
    throw new Error(`Unable to load reviewed appraisals: ${reviewedError.message}`);
  }

  const employeeIds = [...new Set((appraisals ?? []).map((item) => item.employee_id))];
  const cycleIds = [...new Set((appraisals ?? []).map((item) => item.cycle_id))];
  const appraisalIds = (appraisals ?? []).map((item) => item.id);

  const [employeesResult, cyclesResult, goalsResult] = await Promise.all([
    employeeIds.length
      ? admin
          .from("profiles")
          .select("id, full_name, employee_code")
          .in("id", employeeIds)
      : Promise.resolve({ data: [], error: null }),
    cycleIds.length
      ? admin
          .from("appraisal_cycles")
          .select("id, cycle_name")
          .in("id", cycleIds)
      : Promise.resolve({ data: [], error: null }),
    appraisalIds.length
      ? admin
          .from("goals")
          .select(
            "id, appraisal_id, goal_title, goal_description, target_value, achieved_value, measurement_unit, status"
          )
          .in("appraisal_id", appraisalIds)
          .order("created_at")
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (employeesResult.error) {
    throw new Error(`Unable to load employees: ${employeesResult.error.message}`);
  }

  if (cyclesResult.error) {
    throw new Error(`Unable to load appraisal cycles: ${cyclesResult.error.message}`);
  }

  if (goalsResult.error) {
    throw new Error(`Unable to load appraisal goals: ${goalsResult.error.message}`);
  }

  const employeeById = new Map(
    (employeesResult.data ?? []).map((employee) => [employee.id, employee])
  );
  const cycleById = new Map(
    (cyclesResult.data ?? []).map((cycle) => [cycle.id, cycle])
  );

  return (
    <DashboardLayout title="Manager Dashboard" role="manager">
      <DashboardPage
        title="Team Overview"
        description="Review self-assessments and provide manager feedback for your direct reports."
      >
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          title="Direct Reports"
          value={String(reports?.length ?? 0)}
          description="Active employees reporting to you"
        />
        <StatCard
          title="Pending Reviews"
          value={String(appraisals?.length ?? 0)}
          description="Appraisals awaiting your review"
        />
        <StatCard
          title="Reviewed Appraisals"
          value={String(reviewedCount ?? 0)}
          description="Forwarded, returned, or approved"
        />
      </div>

      {appraisals?.length ? (
        <section className="space-y-5">
          {appraisals.map((appraisal) => {
            const employee = employeeById.get(appraisal.employee_id);
            const cycle = cycleById.get(appraisal.cycle_id);

            return (
              <article
                key={appraisal.id}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900">
                      {employee?.full_name ?? "Employee"}
                    </h2>
                    <p className="mt-1 text-sm text-slate-600">
                      {employee?.employee_code ?? ""} · {cycle?.cycle_name ?? "Appraisal cycle"}
                    </p>
                  </div>
                  <StatusBadge status={appraisal.status} />
                </div>

                <div className="mt-5 rounded-lg bg-slate-50 p-4">
                  <h3 className="text-sm font-semibold text-slate-800">
                    Employee self-assessment
                  </h3>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                    {appraisal.self_assessment || "No self-assessment provided."}
                  </p>
                </div>

                <div className="mt-5">
                  <h3 className="text-sm font-semibold text-slate-800">
                    Appraisal goals
                  </h3>
                  {goalsResult.data?.filter(
                    (goal) => goal.appraisal_id === appraisal.id
                  ).length ? (
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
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
                  ) : (
                    <p className="mt-2 text-sm text-slate-600">
                      No goals have been entered.
                    </p>
                  )}
                </div>

                <div className="mt-5">
                  <ManagerReviewForm
                    appraisalId={appraisal.id}
                    initialRating={appraisal.overall_rating}
                    initialFeedback={appraisal.manager_comments ?? ""}
                  />
                </div>
              </article>
            );
          })}
        </section>
      ) : (
        <EmptyState
          title="No appraisals awaiting review"
          description="Employee self-assessments assigned to you will appear here after they are submitted."
        />
      )}
      </DashboardPage>
    </DashboardLayout>
  );
}
