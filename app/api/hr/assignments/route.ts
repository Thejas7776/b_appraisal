import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase-admin";
import { getAuthenticatedProfile } from "@/lib/server-auth";

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function PATCH(request: Request) {
  try {
    const currentUser = await getAuthenticatedProfile();

    if (
      !currentUser ||
      currentUser.profile.employment_status !== "active" ||
      !["admin", "hr"].includes(currentUser.profile.role)
    ) {
      return NextResponse.json(
        { error: "You are not authorized to assign reporting managers." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { employeeId, managerId } = body;

    if (
      typeof employeeId !== "string" ||
      !uuidPattern.test(employeeId) ||
      typeof managerId !== "string" ||
      !uuidPattern.test(managerId)
    ) {
      return NextResponse.json(
        { error: "Select a valid employee and reporting manager." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data: employee, error: employeeError } = await admin
      .from("profiles")
      .select("id, team_id")
      .eq("id", employeeId)
      .eq("role", "employee")
      .eq("employment_status", "active")
      .maybeSingle();

    if (employeeError) {
      console.error("Manager assignment employee lookup error:", employeeError);
      return NextResponse.json(
        { error: "Unable to load the employee." },
        { status: 500 }
      );
    }

    if (!employee?.team_id) {
      return NextResponse.json(
        { error: "The employee is not assigned to a team." },
        { status: 404 }
      );
    }

    if (currentUser.profile.role === "hr") {
      const { data: assignments, error: assignmentError } = await admin
        .from("team_hr_assignments")
        .select("team_id")
        .eq("hr_id", currentUser.user.id);

      if (assignmentError) {
        console.error("Manager assignment HR lookup error:", assignmentError);
        return NextResponse.json(
          { error: "Unable to verify your team assignments." },
          { status: 500 }
        );
      }

      const allowedTeams = new Set([
        ...(assignments ?? []).map((assignment) => assignment.team_id),
        ...(currentUser.profile.team_id ? [currentUser.profile.team_id] : []),
      ]);

      if (!allowedTeams.has(employee.team_id)) {
        return NextResponse.json(
          { error: "This employee is outside your assigned HR teams." },
          { status: 403 }
        );
      }
    }

    const { data: manager, error: managerError } = await admin
      .from("profiles")
      .select("id")
      .eq("id", managerId)
      .eq("role", "manager")
      .eq("employment_status", "active")
      .eq("team_id", employee.team_id)
      .maybeSingle();

    if (managerError) {
      console.error("Reporting manager lookup error:", managerError);
      return NextResponse.json(
        { error: "Unable to verify the selected manager." },
        { status: 500 }
      );
    }

    if (!manager) {
      return NextResponse.json(
        { error: "Select an active manager in the employee's team." },
        { status: 400 }
      );
    }

    const { error: updateError } = await admin
      .from("profiles")
      .update({ manager_id: managerId })
      .eq("id", employeeId)
      .eq("role", "employee")
      .eq("team_id", employee.team_id);

    if (updateError) {
      console.error("Employee manager assignment update error:", updateError);
      return NextResponse.json(
        { error: "Unable to save the reporting manager assignment." },
        { status: 400 }
      );
    }

    return NextResponse.json({ message: "Reporting manager assigned." });
  } catch (error) {
    console.error("Reporting manager assignment request error:", error);
    return NextResponse.json(
      { error: "Unable to assign the reporting manager. Check server logs." },
      { status: 500 }
    );
  }
}
