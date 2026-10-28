import { NextResponse } from "next/server";
import { getAuthenticatedProfile } from "@/lib/server-auth";
import { createAdminClient } from "@/lib/supabase-admin";

const rolesAllowedForHr = ["employee", "manager"] as const;
const rolesAllowedForAdmin = ["employee", "manager", "hr", "admin"] as const;
const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  try {
    const currentUser = await getAuthenticatedProfile();

    if (
      !currentUser ||
      currentUser.profile.employment_status !== "active" ||
      !["admin", "hr"].includes(currentUser.profile.role)
    ) {
      return NextResponse.json(
        { error: "You are not authorized to create company users." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const {
      employee_code: employeeCode,
      full_name: fullName,
      email,
      password,
      role,
      team_id: teamId,
      manager_id: managerId,
    } = body;

    if (
      typeof employeeCode !== "string" ||
      typeof fullName !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string" ||
      typeof role !== "string"
    ) {
      return NextResponse.json(
        { error: "Please complete all required fields." },
        { status: 400 }
      );
    }

    const normalizedCode = employeeCode.trim();
    const normalizedName = fullName.trim();
    const normalizedEmail = email.trim().toLowerCase();
    const mayCreateRole =
      currentUser.profile.role === "admin"
        ? rolesAllowedForAdmin.includes(
            role as (typeof rolesAllowedForAdmin)[number]
          )
        : rolesAllowedForHr.includes(
            role as (typeof rolesAllowedForHr)[number]
          );

    if (
      normalizedCode.length < 1 ||
      normalizedCode.length > 50 ||
      normalizedName.length < 2 ||
      normalizedName.length > 150 ||
      password.length < 8 ||
      password.length > 128 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) ||
      normalizedEmail.length > 254 ||
      !mayCreateRole ||
      (role !== "admin" &&
        (typeof teamId !== "string" || !uuidPattern.test(teamId)))
    ) {
      return NextResponse.json(
        { error: "Please check the user details and selected role, team, and email." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    if (currentUser.profile.role === "hr") {
      const { data: assignments, error: assignmentsError } = await admin
        .from("team_hr_assignments")
        .select("team_id")
        .eq("hr_id", currentUser.user.id);

      if (assignmentsError) {
        console.error("HR user team assignment lookup error:", assignmentsError);
        return NextResponse.json(
          { error: "Unable to verify your HR team assignments." },
          { status: 500 }
        );
      }

      const allowedTeamIds = new Set([
        ...(assignments ?? []).map((assignment) => assignment.team_id),
        ...(currentUser.profile.team_id ? [currentUser.profile.team_id] : []),
      ]);

      if (typeof teamId !== "string" || !allowedTeamIds.has(teamId)) {
        return NextResponse.json(
          { error: "You cannot create users outside your assigned HR teams." },
          { status: 403 }
        );
      }
    }

    if (role !== "admin") {
      const { data: team, error: teamError } = await admin
        .from("teams")
        .select("id")
        .eq("id", teamId)
        .maybeSingle();

      if (teamError) {
        console.error("HR user team lookup error:", teamError);
        return NextResponse.json(
          { error: "Unable to verify the selected team." },
          { status: 500 }
        );
      }

      if (!team) {
        return NextResponse.json(
          { error: "The selected team does not exist." },
          { status: 400 }
        );
      }
    }

    let normalizedManagerId: string | null = null;

    if (role === "employee") {
      if (typeof managerId !== "string" || !uuidPattern.test(managerId)) {
        return NextResponse.json(
          { error: "Please select a reporting manager." },
          { status: 400 }
        );
      }

      const { data: manager, error: managerError } = await admin
        .from("profiles")
        .select("id")
        .eq("id", managerId)
        .eq("role", "manager")
        .eq("employment_status", "active")
        .eq("team_id", teamId)
        .maybeSingle();

      if (managerError) {
        console.error("HR user manager lookup error:", managerError);
        return NextResponse.json(
          { error: "Unable to verify the selected manager." },
          { status: 500 }
        );
      }

      if (!manager) {
        return NextResponse.json(
          { error: "The selected manager is not active in this team." },
          { status: 400 }
        );
      }

      normalizedManagerId = manager.id;
    } else if (managerId) {
      return NextResponse.json(
        { error: "Only employees can be assigned a reporting manager." },
        { status: 400 }
      );
    }

    const { data: created, error: createError } =
      await admin.auth.admin.createUser({
        email: normalizedEmail,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: normalizedName,
          employee_code: normalizedCode,
        },
      });

    if (createError || !created.user) {
      console.error("HR user creation error:", createError);
      return NextResponse.json(
        { error: createError?.message || "Unable to create the account." },
        { status: 400 }
      );
    }

    const { error: profileError } = await admin.from("profiles").insert({
      id: created.user.id,
      employee_code: normalizedCode,
      full_name: normalizedName,
      email: normalizedEmail,
      role,
      team_id: role === "admin" ? null : teamId,
      manager_id: normalizedManagerId,
      employment_status: "active",
    });

    if (profileError) {
      console.error("HR user profile insertion error:", profileError);
      const { error: cleanupError } = await admin.auth.admin.deleteUser(
        created.user.id
      );

      if (cleanupError) {
        console.error("HR account cleanup error:", cleanupError);
      }

      return NextResponse.json(
        {
          error:
            profileError.code === "23505"
              ? "That employee ID or email is already in use."
              : "Unable to save the profile. Check the employee ID and database constraints.",
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { message: `Account created for ${normalizedEmail}. They can now sign in with their email and password.` },
      { status: 201 }
    );
  } catch (error) {
    console.error("HR user creation error:", error);
    return NextResponse.json(
      { error: "Unable to create the account. Check the server logs for details." },
      { status: 500 }
    );
  }
}
