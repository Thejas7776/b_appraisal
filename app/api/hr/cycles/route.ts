import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase-admin";
import { getAuthenticatedProfile } from "@/lib/server-auth";

function isValidDate(value: string) {
  const date = new Date(`${value}T00:00:00.000Z`);
  return (
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

export async function POST(request: Request) {
  try {
    const currentUser = await getAuthenticatedProfile();

    if (
      !currentUser ||
      currentUser.profile.employment_status !== "active" ||
      !["admin", "hr"].includes(currentUser.profile.role)
    ) {
      return NextResponse.json(
        { error: "You are not authorized to create appraisal cycles." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { cycleName, startDate, endDate, submissionDeadline } = body;

    if (
      typeof cycleName !== "string" ||
      typeof startDate !== "string" ||
      typeof endDate !== "string" ||
      typeof submissionDeadline !== "string" ||
      !cycleName.trim() ||
      cycleName.trim().length > 120 ||
      !isValidDate(startDate) ||
      !isValidDate(endDate) ||
      !isValidDate(submissionDeadline) ||
      startDate > endDate ||
      submissionDeadline < startDate ||
      submissionDeadline > endDate
    ) {
      return NextResponse.json(
        {
          error:
            "Enter a cycle name and valid dates. The submission deadline must fall within the cycle dates.",
        },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    let allowedTeamIds: string[] = [];

    if (currentUser.profile.role === "hr") {
      const { data: assignments, error: assignmentsError } = await admin
        .from("team_hr_assignments")
        .select("team_id")
        .eq("hr_id", currentUser.user.id);

      if (assignmentsError) {
        console.error("HR cycle team assignment lookup error:", assignmentsError);
        return NextResponse.json(
          { error: "Unable to verify your HR team assignments." },
          { status: 500 }
        );
      }

      allowedTeamIds = [
        ...new Set([
          ...(assignments ?? []).map((assignment) => assignment.team_id),
          ...(currentUser.profile.team_id ? [currentUser.profile.team_id] : []),
        ]),
      ];

      if (!allowedTeamIds.length) {
        return NextResponse.json(
          { error: "Assign your HR account to a team before creating a cycle." },
          { status: 403 }
        );
      }
    }

    const employeeQuery = admin
      .from("profiles")
      .select("id, manager_id, team_id")
      .eq("role", "employee")
      .eq("employment_status", "active");

    const { data: employees, error: employeesError } =
      currentUser.profile.role === "admin"
        ? await employeeQuery
        : await employeeQuery.in("team_id", allowedTeamIds);

    if (employeesError) {
      console.error("Appraisal cycle employee lookup error:", employeesError);
      return NextResponse.json(
        { error: "Unable to load active employees." },
        { status: 500 }
      );
    }

    if (!employees?.length) {
      return NextResponse.json(
        { error: "Add at least one active employee before creating a cycle." },
        { status: 400 }
      );
    }

    const managerIds = [
      ...new Set(
        employees
          .map((employee) => employee.manager_id)
          .filter((managerId): managerId is string => !!managerId)
      ),
    ];
    const { data: managers, error: managersError } = managerIds.length
      ? await admin
          .from("profiles")
          .select("id, team_id")
          .in("id", managerIds)
          .eq("role", "manager")
          .eq("employment_status", "active")
      : { data: [], error: null };

    if (managersError) {
      console.error("Appraisal cycle manager lookup error:", managersError);
      return NextResponse.json(
        { error: "Unable to verify employee reporting managers." },
        { status: 500 }
      );
    }

    const managerById = new Map(
      (managers ?? []).map((manager) => [manager.id, manager])
    );
    const withoutManager = employees.filter((employee) => {
      if (!employee.manager_id) {
        return true;
      }

      const manager = managerById.get(employee.manager_id);
      return !manager || manager.team_id !== employee.team_id;
    });

    if (withoutManager.length) {
      return NextResponse.json(
        {
          error: `${withoutManager.length} active employee(s) need a reporting manager before the cycle can be created.`,
        },
        { status: 400 }
      );
    }

    const { data: cycle, error: cycleError } = await admin
      .from("appraisal_cycles")
      .insert({
        cycle_name: cycleName.trim(),
        start_date: startDate,
        end_date: endDate,
        submission_deadline: submissionDeadline,
        status: "active",
        created_by: currentUser.user.id,
      })
      .select("id")
      .single();

    if (cycleError || !cycle) {
      console.error("Appraisal cycle creation error:", cycleError);
      return NextResponse.json(
        { error: "Unable to create the appraisal cycle." },
        { status: 400 }
      );
    }

    const { error: appraisalsError } = await admin.from("appraisals").insert(
      employees.map((employee) => ({
        employee_id: employee.id,
        manager_id: employee.manager_id,
        cycle_id: cycle.id,
        status: "draft",
      }))
    );

    if (appraisalsError) {
      console.error("Appraisal cycle assignment error:", appraisalsError);
      const { error: cleanupError } = await admin
        .from("appraisal_cycles")
        .delete()
        .eq("id", cycle.id);

      if (cleanupError) {
        console.error("Appraisal cycle cleanup error:", cleanupError);
      }

      return NextResponse.json(
        {
          error:
            "The cycle was not assigned to employees. Check whether each employee already has an appraisal in this cycle.",
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        message: `Created the cycle and assigned ${employees.length} employee appraisals.`,
        cycleId: cycle.id,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Appraisal cycle request error:", error);
    return NextResponse.json(
      { error: "Unable to create the appraisal cycle. Check server logs." },
      { status: 500 }
    );
  }
}
