
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase-admin";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      fullName,
      employeeCode,
      email,
      password,
      role,
      teamId,
      managerId,
    } = body;

    if (
      typeof fullName !== "string" ||
      typeof employeeCode !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string" ||
      typeof role !== "string"
    ) {
      return NextResponse.json(
        { error: "Please complete all required fields." },
        { status: 400 }
      );
    }

    const name = fullName.trim();
    const code = employeeCode.trim();
    const normalizedEmail = email.trim().toLowerCase();

    if (
      name.length < 2 ||
      code.length < 1 ||
      password.length < 8 ||
      password.length > 128 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) ||
      normalizedEmail.length > 254 ||
      role !== "employee"
    ) {
      return NextResponse.json(
        { error: "Public registration is for employee accounts. Ask an active Admin or HR user to create manager, HR, or Admin accounts." },
        { status: 400 }
      );
    }

    if (
      typeof teamId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        teamId
      )
    ) {
      return NextResponse.json(
        { error: "Please select a team." },
        { status: 400 }
      );
    }

    if (
      typeof managerId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        managerId
      )
    ) {
      return NextResponse.json(
        { error: "Please select an active reporting manager." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();

    const { data: team, error: teamError } = await admin
      .from("teams")
      .select("id")
      .eq("id", teamId)
      .maybeSingle();

    if (teamError) {
      console.error("Supabase team lookup error:", teamError);

      return NextResponse.json(
        { error: "Unable to verify the selected team. Please try again." },
        { status: 500 }
      );
    }

    if (!team) {
      return NextResponse.json(
        { error: "The selected team was not found. Please choose a valid team." },
        { status: 400 }
      );
    }

    const { data: manager, error: managerError } = await admin
      .from("profiles")
      .select("id")
      .eq("id", managerId)
      .eq("team_id", team.id)
      .eq("role", "manager")
      .eq("employment_status", "active")
      .maybeSingle();

    if (managerError) {
      console.error("Supabase manager lookup error:", managerError);
      return NextResponse.json(
        { error: "Unable to verify the selected manager." },
        { status: 500 }
      );
    }

    if (!manager) {
      return NextResponse.json(
        { error: "Select an active manager from your selected team." },
        { status: 400 }
      );
    }

    const normalizedManagerId = manager.id;

    const { data: created, error: createError } =
      await admin.auth.admin.createUser({
        email: normalizedEmail,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: name,
          employee_code: code,
        },
      });

    if (createError || !created.user) {
      console.error("Supabase user creation error:", createError);

      return NextResponse.json(
        { error: createError?.message || "Unable to create the account." },
        { status: 400 }
      );
    }

    const { error: profileError } = await admin.from("profiles").insert({
      id: created.user.id,
      employee_code: code,
      full_name: name,
      email: normalizedEmail,
      role: "employee",
      team_id: team.id,
      manager_id: normalizedManagerId,
      employment_status: "active",
    });

    if (profileError) {
      console.error("Supabase profile insertion error:", profileError);

      const { error: cleanupError } = await admin.auth.admin.deleteUser(
        created.user.id
      );

      if (cleanupError) {
        console.error("Supabase orphaned user cleanup error:", cleanupError);
      }

      return NextResponse.json(
        {
          error: profileError.code === "23505"
            ? "That employee ID or email is already in use."
            : profileError.code === "23503"
              ? "The selected team is no longer available."
              : "Unable to save the profile. Check the employee ID and database constraints.",
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        message:
          "Account created. You can now sign in with your email and password.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Registration API error:", error);

    return NextResponse.json(
      { error: "Registration failed. Check the terminal for details." },
      { status: 500 }
    );
  }
}
