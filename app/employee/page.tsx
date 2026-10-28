
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase-admin";
import { getAuthenticatedProfile } from "@/lib/server-auth";

import DashboardPage from "@/components/layout/DashboardPage";
import DashboardLayout from "@/components/layout/DashboardLayout";
import StatCard from "@/components/dashboard/StatCard";
import EmptyState from "@/components/ui/EmptyState";
import StatusBadge from "@/components/dashboard/StatusBadge";
import EmployeeAppraisal from "@/components/appraisal/EmployeeAppraisal";

export default async function EmployeePage() {
  const currentUser = await getAuthenticatedProfile();

  if (!currentUser) {
    redirect("/login");
  }

  if (
    currentUser.profile.role !== "employee" ||
    currentUser.profile.employment_status !== "active"
  ) {
    redirect("/login");
  }

  const admin = createAdminClient();

  const { data: appraisal, error: appraisalError } = await admin
    .from("appraisals")
    .select(
      "id, cycle_id, self_assessment, self_ratings, status, submitted_at, overall_rating"
    )
    .eq("employee_id", currentUser.user.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (appraisalError) {
    throw new Error(
      `Unable to load your appraisal: ${appraisalError.message}`
    );
  }

  let cycleName = "No active cycle";
  let submissionDeadline: string | null = null;

  let reviewHistory: {
    id: string;
    decision: string;
    comments: string | null;
    created_at: string;
    approver_id: string;
    approverName?: string;
  }[] = [];

  let goals: {
    id: string;
    goal_title: string;
    goal_description: string | null;
    target_value: number | null;
    achieved_value: number | null;
    measurement_unit: string | null;
    employee_comments: string | null;
    status: string;
  }[] = [];

  if (appraisal) {
    const [
      { data: cycle, error: cycleError },
      { data: loadedGoals, error: goalsError },
      { data: history, error: historyError },
    ] = await Promise.all([
      admin
        .from("appraisal_cycles")
        .select("cycle_name, submission_deadline")
        .eq("id", appraisal.cycle_id)
        .maybeSingle(),

      admin
        .from("goals")
        .select(
          "id, goal_title, goal_description, target_value, achieved_value, measurement_unit, employee_comments, status"
        )
        .eq("appraisal_id", appraisal.id)
        .order("created_at"),

      admin
        .from("approval_history")
        .select("id, decision, comments, created_at, approver_id")
        .eq("appraisal_id", appraisal.id)
        .order("created_at", { ascending: false }),
    ]);

    if (cycleError) {
      throw new Error(
        `Unable to load the appraisal cycle: ${cycleError.message}`
      );
    }

    if (goalsError) {
      throw new Error(
        `Unable to load appraisal goals: ${goalsError.message}`
      );
    }

    if (historyError) {
      throw new Error(
        `Unable to load appraisal history: ${historyError.message}`
      );
    }

    const approverIds = [
      ...new Set((history ?? []).map((item) => item.approver_id)),
    ];

    const { data: approvers, error: approversError } = approverIds.length
      ? await admin
          .from("profiles")
          .select("id, full_name")
          .in("id", approverIds)
      : { data: [], error: null };

    if (approversError) {
      throw new Error(
        `Unable to load reviewers: ${approversError.message}`
      );
    }

    const approverNames = new Map(
      (approvers ?? []).map((approver) => [
        approver.id,
        approver.full_name,
      ])
    );

    cycleName = cycle?.cycle_name ?? cycleName;
    submissionDeadline = cycle?.submission_deadline ?? null;
    goals = loadedGoals ?? [];

    reviewHistory = (history ?? []).map((item) => ({
      ...item,
      approverName: approverNames.get(item.approver_id),
    }));
  }

  const editable =
    !!appraisal &&
    ["draft", "returned_for_changes"].includes(appraisal.status);

  return (
    <DashboardLayout title="Employee Dashboard" role="employee">
      <DashboardPage
        title="My Overview"
        description="View your appraisal progress and performance goals."
      >
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <StatCard
            title="Current Appraisal"
            value={appraisal ? cycleName : "—"}
            description="Your current appraisal cycle"
          />

          

          <StatCard
            title="Appraisal Status"
            value={appraisal?.status.replaceAll("_", " ") ?? "—"}
            description="Your current review progress"
          />
        </div>

        {appraisal ? (
          <section className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-5">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  {cycleName}
                </h2>

                <p className="mt-1 text-sm text-slate-600">
                  {submissionDeadline
                    ? `Submission deadline: ${submissionDeadline}`
                    : "No submission deadline set"}
                </p>
              </div>

              <StatusBadge status={appraisal.status} />
            </div>

            <EmployeeAppraisal
              appraisalId={appraisal.id}
              status={appraisal.status}
              selfAssessment={appraisal.self_assessment}
              selfRatings={
                appraisal.self_ratings as Record<string, number> | null
              }
              goals={goals}
              editable={editable}
            />

            {reviewHistory.length > 0 && (
              <section className="rounded-xl border border-slate-200 bg-white p-5">
                <h2 className="text-lg font-semibold text-slate-900">
                  Review history
                </h2>

                <ol className="mt-4 space-y-4">
                  {reviewHistory.map((item) => (
                    <li
                      key={item.id}
                      className="border-l-2 border-blue-200 pl-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-medium text-slate-900">
                          {item.decision.replaceAll("_", " ")}
                        </p>

                        <time
                          dateTime={item.created_at}
                          className="text-xs text-slate-500"
                        >
                          {new Date(item.created_at).toLocaleString()}
                        </time>
                      </div>

                      <p className="mt-1 text-xs text-slate-500">
                        {item.approverName ?? "Reviewer"}
                      </p>

                      {item.comments && (
                        <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                          {item.comments}
                        </p>
                      )}
                    </li>
                  ))}
                </ol>
              </section>
            )}
          </section>
        ) : (
          <EmptyState
            title="No appraisal assigned yet"
            description="When HR creates an appraisal cycle, its goals and self-assessment will appear here."
          />
        )}
      </DashboardPage>
    </DashboardLayout>
  );
}
