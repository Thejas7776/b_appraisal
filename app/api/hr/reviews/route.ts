import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase-admin";
import { getAuthenticatedProfile } from "@/lib/server-auth";

export async function POST(request: Request) {
  try {
    const currentUser = await getAuthenticatedProfile();

    if (
      !currentUser ||
      currentUser.profile.employment_status !== "active" ||
      !["admin", "hr"].includes(currentUser.profile.role)
    ) {
      return NextResponse.json(
        { error: "You are not authorized to make HR appraisal decisions." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { appraisalId, decision, comments } = body;

    if (
      typeof appraisalId !== "string" ||
      !["approve", "return"].includes(decision) ||
      typeof comments !== "string" ||
      comments.trim().length < 3 ||
      comments.trim().length > 5000
    ) {
      return NextResponse.json(
        { error: "Enter a decision and at least 3 characters of HR comments." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data: appraisal, error: appraisalError } = await admin
      .from("appraisals")
      .select("id, employee_id, status")
      .eq("id", appraisalId)
      .maybeSingle();

    if (appraisalError) {
      console.error("HR appraisal lookup error:", appraisalError);
      return NextResponse.json(
        { error: "Unable to load the appraisal." },
        { status: 500 }
      );
    }

    if (!appraisal) {
      return NextResponse.json(
        { error: "Appraisal not found." },
        { status: 404 }
      );
    }

    if (appraisal.status !== "hr_review") {
      return NextResponse.json(
        { error: "This appraisal is not awaiting HR review." },
        { status: 409 }
      );
    }

    if (currentUser.profile.role !== "admin") {
      const { data: employee, error: employeeError } = await admin
        .from("profiles")
        .select("team_id")
        .eq("id", appraisal.employee_id)
        .maybeSingle();

      if (employeeError) {
        console.error("HR appraisal employee lookup error:", employeeError);
        return NextResponse.json(
          { error: "Unable to verify the appraisal team." },
          { status: 500 }
        );
      }

      if (!employee?.team_id) {
        return NextResponse.json(
          { error: "This appraisal is not assigned to an HR team." },
          { status: 403 }
        );
      }

      const { data: assignment, error: assignmentError } = await admin
        .from("team_hr_assignments")
        .select("id")
        .eq("hr_id", currentUser.user.id)
        .eq("team_id", employee.team_id)
        .limit(1)
        .maybeSingle();

      if (assignmentError) {
        console.error("HR assignment lookup error:", assignmentError);
        return NextResponse.json(
          { error: "Unable to verify your HR team assignment." },
          { status: 500 }
        );
      }

      if (!assignment && currentUser.profile.team_id !== employee.team_id) {
        return NextResponse.json(
          { error: "This appraisal is outside your assigned HR teams." },
          { status: 403 }
        );
      }
    }

    const historyDecision =
      decision === "approve" ? "approved" : "returned_for_changes";
    const nextStatus =
      decision === "approve" ? "approved" : "returned_for_changes";
    const trimmedComments = comments.trim();

    const { data: priorHistory, error: historyLookupError } = await admin
      .from("approval_history")
      .select("id")
      .eq("appraisal_id", appraisalId)
      .eq("approver_id", currentUser.user.id)
      .eq("decision", historyDecision)
      .limit(1)
      .maybeSingle();

    if (historyLookupError) {
      console.error("HR approval history lookup error:", historyLookupError);
      return NextResponse.json(
        { error: "Unable to prepare approval history." },
        { status: 500 }
      );
    }

    if (priorHistory) {
      const { error } = await admin
        .from("approval_history")
        .update({ comments: trimmedComments })
        .eq("id", priorHistory.id);

      if (error) {
        console.error("HR approval history update error:", error);
        return NextResponse.json(
          { error: "Unable to update approval history." },
          { status: 400 }
        );
      }
    } else {
      const { error } = await admin.from("approval_history").insert({
        appraisal_id: appraisalId,
        approver_id: currentUser.user.id,
        decision: historyDecision,
        comments: trimmedComments,
      });

      if (error) {
        console.error("HR approval history insertion error:", error);
        return NextResponse.json(
          { error: "Unable to record the HR decision." },
          { status: 400 }
        );
      }
    }

    const { data: priorFeedback, error: feedbackLookupError } = await admin
      .from("appraisal_feedback")
      .select("id")
      .eq("appraisal_id", appraisalId)
      .eq("reviewer_id", currentUser.user.id)
      .eq("reviewer_role", "hr")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (feedbackLookupError) {
      console.error("HR feedback lookup error:", feedbackLookupError);
      return NextResponse.json(
        { error: "Unable to prepare HR feedback." },
        { status: 500 }
      );
    }

    const feedbackWrite = priorFeedback
      ? await admin
          .from("appraisal_feedback")
          .update({ feedback: trimmedComments })
          .eq("id", priorFeedback.id)
      : await admin.from("appraisal_feedback").insert({
          appraisal_id: appraisalId,
          reviewer_id: currentUser.user.id,
          reviewer_role: "hr",
          feedback: trimmedComments,
        });

    if (feedbackWrite.error) {
      console.error("HR feedback save error:", feedbackWrite.error);
      return NextResponse.json(
        { error: "Unable to save HR feedback." },
        { status: 400 }
      );
    }

    const { data: updatedAppraisal, error: updateError } = await admin
      .from("appraisals")
      .update({
        status: nextStatus,
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", appraisalId)
      .eq("status", "hr_review")
      .select("id")
      .maybeSingle();

    if (updateError) {
      console.error("HR appraisal decision update error:", updateError);
      return NextResponse.json(
        { error: "Decision notes were saved, but appraisal status could not be updated." },
        { status: 400 }
      );
    }

    if (!updatedAppraisal) {
      return NextResponse.json(
        { error: "Another HR decision was submitted. Refresh to see the latest status." },
        { status: 409 }
      );
    }

    return NextResponse.json({
      message:
        decision === "approve"
          ? "Appraisal approved."
          : "Appraisal returned to the employee for changes.",
    });
  } catch (error) {
    console.error("HR appraisal review request error:", error);
    return NextResponse.json(
      { error: "Unable to save the HR decision. Check server logs." },
      { status: 500 }
    );
  }
}
