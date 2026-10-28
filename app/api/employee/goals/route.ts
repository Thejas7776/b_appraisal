import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase-admin";
import { getAuthenticatedProfile } from "@/lib/server-auth";

async function getEditableAppraisal(
  appraisalId: string,
  employeeId: string,
  admin: ReturnType<typeof createAdminClient>
) {
  const { data: appraisal, error } = await admin
    .from("appraisals")
    .select("id, employee_id, cycle_id, status")
    .eq("id", appraisalId)
    .eq("employee_id", employeeId)
    .maybeSingle();

  if (error) {
    throw new Error(`Unable to verify appraisal access: ${error.message}`);
  }

  if (!appraisal) {
    return { error: "Appraisal not found.", status: 404 as const };
  }

  if (!["draft", "returned_for_changes"].includes(appraisal.status)) {
    return {
      error: "This appraisal is locked after submission.",
      status: 409 as const,
    };
  }

  const { data: cycle, error: cycleError } = await admin
    .from("appraisal_cycles")
    .select("submission_deadline, status")
    .eq("id", appraisal.cycle_id)
    .maybeSingle();

  if (cycleError) {
    throw new Error(`Unable to load appraisal cycle: ${cycleError.message}`);
  }

  const today = new Date().toISOString().slice(0, 10);

  if (
    !cycle ||
    cycle.status !== "active" ||
    (cycle.submission_deadline && cycle.submission_deadline < today)
  ) {
    return {
      error: "This appraisal cycle is closed for employee updates.",
      status: 409 as const,
    };
  }

  return { appraisal, status: 200 as const };
}

export async function POST(request: Request) {
  try {
    const currentUser = await getAuthenticatedProfile();

    if (
      !currentUser ||
      currentUser.profile.role !== "employee" ||
      currentUser.profile.employment_status !== "active"
    ) {
      return NextResponse.json(
        { error: "Only active employees can add appraisal goals." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const {
      appraisalId,
      goalTitle,
      goalDescription,
      targetValue,
      measurementUnit,
    } = body;

    const target = Number(targetValue);

    if (
      typeof appraisalId !== "string" ||
      typeof goalTitle !== "string" ||
      !goalTitle.trim() ||
      goalTitle.trim().length > 150 ||
      (goalDescription !== undefined &&
        (typeof goalDescription !== "string" ||
          goalDescription.length > 2000)) ||
      !Number.isFinite(target) ||
      target <= 0 ||
      (measurementUnit !== undefined &&
        (typeof measurementUnit !== "string" ||
          measurementUnit.length > 50))
    ) {
      return NextResponse.json(
        { error: "Please enter a valid goal title, target, and unit." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const access = await getEditableAppraisal(
      appraisalId,
      currentUser.user.id,
      admin
    );

    if (!access.appraisal) {
      return NextResponse.json(
        { error: access.error },
        { status: access.status }
      );
    }

    const { error } = await admin.from("goals").insert({
      appraisal_id: appraisalId,
      goal_title: goalTitle.trim(),
      goal_description: goalDescription?.trim() || null,
      target_value: target,
      achieved_value: 0,
      measurement_unit: measurementUnit?.trim() || null,
      status: "in_progress",
      employee_comments: null,
    });

    if (error) {
      console.error("Employee goal insertion error:", error);
      return NextResponse.json(
        { error: "Unable to save the goal. Check the goal fields and database constraints." },
        { status: 400 }
      );
    }

    return NextResponse.json({ message: "Goal added." }, { status: 201 });
  } catch (error) {
    console.error("Employee goal creation error:", error);
    return NextResponse.json(
      { error: "Unable to save the goal. Check server logs." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const currentUser = await getAuthenticatedProfile();

    if (
      !currentUser ||
      currentUser.profile.role !== "employee" ||
      currentUser.profile.employment_status !== "active"
    ) {
      return NextResponse.json(
        { error: "Only active employees can update appraisal goals." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { goalId, achievedValue, employeeComments } = body;
    const achieved = Number(achievedValue);

    if (
      typeof goalId !== "string" ||
      !Number.isFinite(achieved) ||
      achieved < 0 ||
      (employeeComments !== undefined &&
        (typeof employeeComments !== "string" ||
          employeeComments.length > 2000))
    ) {
      return NextResponse.json(
        { error: "Please enter a valid achieved value and comment." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data: goal, error: goalError } = await admin
      .from("goals")
      .select("id, appraisal_id, target_value")
      .eq("id", goalId)
      .maybeSingle();

    if (goalError) {
      console.error("Employee goal lookup error:", goalError);
      return NextResponse.json(
        { error: "Unable to load this goal." },
        { status: 500 }
      );
    }

    if (!goal) {
      return NextResponse.json({ error: "Goal not found." }, { status: 404 });
    }

    const access = await getEditableAppraisal(
      goal.appraisal_id,
      currentUser.user.id,
      admin
    );

    if (!access.appraisal) {
      return NextResponse.json(
        { error: access.error },
        { status: access.status }
      );
    }

    const { error } = await admin
      .from("goals")
      .update({
        achieved_value: achieved,
        employee_comments: employeeComments?.trim() || null,
        status:
          achieved >= Number(goal.target_value) ? "completed" : "in_progress",
      })
      .eq("id", goalId);

    if (error) {
      console.error("Employee goal update error:", error);
      return NextResponse.json(
        { error: "Unable to update the goal." },
        { status: 400 }
      );
    }

    return NextResponse.json({ message: "Goal progress updated." });
  } catch (error) {
    console.error("Employee goal update request error:", error);
    return NextResponse.json(
      { error: "Unable to update the goal. Check server logs." },
      { status: 500 }
    );
  }
}
