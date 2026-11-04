import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase-admin";
import { getAuthenticatedProfile } from "@/lib/server-auth";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const currentUser = await getAuthenticatedProfile();

    console.log("Employee submission auth check:", {
  userId: currentUser?.user.id,
  role: currentUser?.profile.role,
  employmentStatus: currentUser?.profile.employment_status,
});
    if (
      !currentUser ||
      currentUser.profile.role !== "employee" ||
      currentUser.profile.employment_status !== "active"
    ) {
      return NextResponse.json(
        { error: "Only active employees can submit an appraisal." },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const body = await request.json();
    const selfAssessment = body.selfAssessment;
    const selfRatings = body.selfRatings;
    const submit = body.submit === true;

    const ratingKeys = [
  "quality_of_work",
  "productivity",
  "communication",
  "teamwork",
  "attendance",
];

const validRatings =
  selfRatings !== null &&
  typeof selfRatings === "object" &&
  !Array.isArray(selfRatings) &&
  ratingKeys.every(
    (key) =>
      Number.isInteger(selfRatings[key]) &&
      selfRatings[key] >= 1 &&
      selfRatings[key] <= 5
  );

if (submit && !validRatings) {
  return NextResponse.json(
    { error: "Please provide a rating from 1 to 5 for all 5 categories." },
    { status: 400 }
  );
}

    if (
      typeof selfAssessment !== "string" ||
      selfAssessment.trim().length < (submit ? 20 : 1) ||
      selfAssessment.trim().length > 10000
    ) {
      return NextResponse.json(
        {
          error: submit
            ? "Write a self-assessment between 20 and 10,000 characters."
            : "Enter some self-assessment text before saving.",
        },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data: appraisal, error: appraisalError } = await admin
      .from("appraisals")
      .select("id, cycle_id, status")
      .eq("id", id)
      .eq("employee_id", currentUser.user.id)
      .maybeSingle();

    if (appraisalError) {
      console.error("Employee appraisal lookup error:", appraisalError);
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

    if (!["draft", "returned_for_changes"].includes(appraisal.status)) {
      return NextResponse.json(
        { error: "This appraisal has already been submitted." },
        { status: 409 }
      );
    }

    const { data: cycle, error: cycleError } = await admin
      .from("appraisal_cycles")
      .select("submission_deadline, status")
      .eq("id", appraisal.cycle_id)
      .maybeSingle();

    if (cycleError) {
      console.error("Employee appraisal cycle lookup error:", cycleError);
      return NextResponse.json(
        { error: "Unable to load the appraisal cycle." },
        { status: 500 }
      );
    }

    const today = new Date().toISOString().slice(0, 10);

    if (!cycle || cycle.status !== "active") {
      return NextResponse.json(
        { error: "The appraisal cycle is closed." },
        { status: 409 }
      );
    }

    if (
      submit &&
      cycle.submission_deadline &&
      cycle.submission_deadline < today
    ) {
      return NextResponse.json(
        { error: "The submission deadline has passed." },
        { status: 409 }
      );
    }

    

    const updateData = submit
  ? {
      self_assessment: selfAssessment.trim(),
      self_ratings: selfRatings,
      submitted_at: new Date().toISOString(),
      status: "self_assessment_submitted",
    }
  : {
      self_assessment: selfAssessment.trim(),
      self_ratings: selfRatings ?? {},
    };

    const { data: updatedAppraisal, error: updateError } = await admin
      .from("appraisals")
      .update(updateData)
      .eq("id", id)
      .eq("employee_id", currentUser.user.id)
      .eq("status", appraisal.status)
      .select("id")
      .maybeSingle();

    if (updateError) {
      console.error("Employee appraisal submission error:", updateError);
      return NextResponse.json(
        { error: "Unable to submit the self-assessment." },
        { status: 400 }
      );
    }

    if (!updatedAppraisal) {
      return NextResponse.json(
        { error: "The appraisal changed while you were editing. Refresh and try again." },
        { status: 409 }
      );
    }

    return NextResponse.json({
      message: submit
        ? "Self-assessment submitted."
        : "Self-assessment draft saved.",
    });
  } catch (error) {
    console.error("Employee appraisal submission request error:", error);
    return NextResponse.json(
      { error: "Unable to submit the self-assessment. Check server logs." },
      { status: 500 }
    );
  }
}
