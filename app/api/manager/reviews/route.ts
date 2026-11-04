import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase-admin";
import { getAuthenticatedProfile } from "@/lib/server-auth";

export async function POST(request: Request) {
  try {
    const currentUser = await getAuthenticatedProfile();

    if (
      !currentUser ||
      currentUser.profile.role !== "manager" ||
      currentUser.profile.employment_status !== "active"
    ) {
      return NextResponse.json(
        { error: "Only active managers can review appraisals." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { appraisalId, ratings, feedback, decision } = body;
    const numericRating = Number(ratings);

    if (
      typeof appraisalId !== "string" ||
      !ratings ||
typeof ratings !== "object" ||
Array.isArray(ratings) ||
![
  "quality_of_work",
  "productivity",
  "communication",
  "teamwork",
  "attendance",
].every(
  (key) =>
    Number.isInteger(ratings[key]) &&
    ratings[key] >= 1 &&
    ratings[key] <= 5
) ||
      typeof feedback !== "string" ||
      feedback.trim().length < 3 ||
      feedback.trim().length > 5000 ||
      !["forward", "return"].includes(decision)
    ) {
      return NextResponse.json(
        { error: "Enter a rating, feedback, and a valid review decision." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data: appraisal, error: appraisalError } = await admin
      .from("appraisals")
      .select("id, employee_id, status")
      .eq("id", appraisalId)
      .eq("manager_id", currentUser.user.id)
      .maybeSingle();

    if (appraisalError) {
      console.error("Manager appraisal lookup error:", appraisalError);
      return NextResponse.json(
        { error: "Unable to load the assigned appraisal." },
        { status: 500 }
      );
    }

    if (!appraisal) {
      return NextResponse.json(
        { error: "This appraisal is not assigned to you." },
        { status: 404 }
      );
    }

    if (!["self_assessment_submitted", "manager_review"].includes(appraisal.status)) {
      return NextResponse.json(
        { error: "This appraisal is not awaiting manager review." },
        { status: 409 }
      );
    }

    const nextStatus =
      decision === "forward" ? "hr_review" : "returned_for_changes";
   const historyDecision =
  decision === "forward" ? "approved" : "returned_for_changes";

    const { data: priorFeedback, error: feedbackLookupError } = await admin
      .from("appraisal_feedback")
      .select("id")
      .eq("appraisal_id", appraisalId)
      .eq("reviewer_id", currentUser.user.id)
      .eq("reviewer_role", "manager")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (feedbackLookupError) {
      console.error("Manager feedback lookup error:", feedbackLookupError);
      return NextResponse.json(
        { error: "Unable to prepare the manager review." },
        { status: 500 }
      );
    }

    const feedbackWrite = priorFeedback
      ? await admin
          .from("appraisal_feedback")
          .update({ feedback: feedback.trim() })
          .eq("id", priorFeedback.id)
      : await admin.from("appraisal_feedback").insert({
          appraisal_id: appraisalId,
          reviewer_id: currentUser.user.id,
          reviewer_role: "manager",
          feedback: feedback.trim(),
        });

    if (feedbackWrite.error) {
      console.error("Manager feedback save error:", feedbackWrite.error);
      return NextResponse.json(
        { error: "Unable to save manager feedback." },
        { status: 400 }
      );
    }

    const { data: priorHistory, error: historyLookupError } = await admin
      .from("approval_history")
      .select("id")
      .eq("appraisal_id", appraisalId)
      .eq("approver_id", currentUser.user.id)
      .eq("decision", historyDecision)
      .limit(1)
      .maybeSingle();

    if (historyLookupError) {
      console.error("Manager approval history lookup error:", historyLookupError);
      return NextResponse.json(
        { error: "Unable to prepare the review history." },
        { status: 500 }
      );
    }

    if (priorHistory) {
      const { error } = await admin
        .from("approval_history")
        .update({ comments: feedback.trim() })
        .eq("id", priorHistory.id);

      if (error) {
  console.error("Manager approval history insertion error:", error);

  return NextResponse.json(
    {
      error: "Unable to record the manager review.",
      details: error.message,
      code: error.code,
      hint: error.hint,
    },
    { status: 400 }
  );
}
    } else {
      const { error } = await admin.from("approval_history").insert({
        appraisal_id: appraisalId,
        approver_id: currentUser.user.id,
        decision: historyDecision,
        comments: feedback.trim(),
      });

     if (error) {
  console.error("Manager approval history insertion error:", error);

  return NextResponse.json(
    {
      error: "Unable to record the manager review.",
      details: error.message,
      code: error.code,
      hint: error.hint,
    },
    { status: 400 }
  );
}
    }

    const { data: updatedAppraisal, error: updateError } = await admin
      .from("appraisals")
      .update({
  manager_comments: feedback.trim(),
  manager_ratings: ratings,
 overall_rating: Math.round(
  (
    ratings.quality_of_work +
    ratings.productivity +
    ratings.communication +
    ratings.teamwork +
    ratings.attendance
  ) / 5
),
  reviewed_at: new Date().toISOString(),
  status: nextStatus,
})
      .eq("id", appraisalId)
      .eq("manager_id", currentUser.user.id)
      .eq("status", appraisal.status)
      .select("id")
      .maybeSingle();

    if (updateError) {
      console.error("Manager appraisal update error:", updateError);
      return NextResponse.json(
        { error: "Review notes were saved, but appraisal status could not be updated." },
        { status: 400 }
      );
    }

    if (!updatedAppraisal) {
      return NextResponse.json(
        { error: "Another review update was submitted. Refresh and check the appraisal status." },
        { status: 409 }
      );
    }

    return NextResponse.json({
      message:
        decision === "forward"
          ? "Review sent to HR."
          : "Appraisal returned to the employee.",
    });
  } catch (error) {
    console.error("Manager review request error:", error);
    return NextResponse.json(
      { error: "Unable to submit the manager review. Check server logs." },
      { status: 500 }
    );
  }
}
