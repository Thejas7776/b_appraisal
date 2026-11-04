import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase-admin";
import { getAuthenticatedProfile } from "@/lib/server-auth";

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const maxSalaryAmount = 999999999999.99;

async function authorizeSalaryAccess() {
  const currentUser = await getAuthenticatedProfile();

  if (
    !currentUser ||
    currentUser.profile.employment_status !== "active" ||
    !["admin", "hr"].includes(currentUser.profile.role)
  ) {
    return {
      response: NextResponse.json(
        { error: "You are not authorized to manage employee salaries." },
        { status: 403 }
      ),
    };
  }

  const admin = createAdminClient();
  let allowedTeamIds: Set<string> | null = null;

  if (currentUser.profile.role === "hr") {
    const { data: assignments, error } = await admin
      .from("team_hr_assignments")
      .select("team_id")
      .eq("hr_id", currentUser.user.id);

    if (error) {
      console.error("Salary HR team assignment lookup error:", error);
      return {
        response: NextResponse.json(
          { error: "Unable to verify your HR team assignments." },
          { status: 500 }
        ),
      };
    }

    allowedTeamIds = new Set([
      ...(assignments ?? []).map((assignment) => assignment.team_id),
      ...(currentUser.profile.team_id ? [currentUser.profile.team_id] : []),
    ]);
  }

  return { currentUser, admin, allowedTeamIds };
}

async function loadEmployees(
  admin: ReturnType<typeof createAdminClient>,
  allowedTeamIds: Set<string> | null
) {
  let query = admin
    .from("profiles")
    .select("id, full_name, employee_code, team_id")
    .eq("role", "employee")
    .order("full_name", { ascending: true });

  if (allowedTeamIds) {
    const teamIds = [...allowedTeamIds];
    if (!teamIds.length) return { data: [], error: null };
    query = query.in("team_id", teamIds);
  }

  return query;
}

export async function GET() {
  try {
    const access = await authorizeSalaryAccess();
    if ("response" in access) return access.response;

    const { data: employees, error: employeeError } = await loadEmployees(
      access.admin,
      access.allowedTeamIds
    );

    if (employeeError) {
      console.error("Salary employee lookup error:", employeeError);
      return NextResponse.json(
        { error: "Unable to load employees." },
        { status: 500 }
      );
    }

    const employeeIds = (employees ?? []).map((employee) => employee.id);
    const { data: salaries, error: salaryError } = employeeIds.length
      ? await access.admin
          .from("employee_salaries")
          .select("employee_id, salary_amount, currency, updated_by, updated_at")
          .in("employee_id", employeeIds)
      : { data: [], error: null };

    if (salaryError) {
      console.error("Salary record lookup error:", salaryError);
      return NextResponse.json(
        { error: "Unable to load salary records." },
        { status: 500 }
      );
    }

    const salaryByEmployeeId = new Map(
      (salaries ?? []).map((salary) => [salary.employee_id, salary])
    );

    return NextResponse.json({
      employees: (employees ?? []).map((employee) => ({
        ...employee,
        salary: salaryByEmployeeId.get(employee.id) ?? null,
      })),
    });
  } catch (error) {
    console.error("Salary list request error:", error);
    return NextResponse.json(
      { error: "Unable to load salary records. Check server logs." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const access = await authorizeSalaryAccess();
    if ("response" in access) return access.response;

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Enter valid JSON salary details." },
        { status: 400 }
      );
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { error: "Enter valid salary details." },
        { status: 400 }
      );
    }

    const {
      employeeId,
      salaryAmount,
      currency,
      updated_by: suppliedUpdatedBy,
    } = body as Record<string, unknown>;

    if (
      typeof employeeId !== "string" ||
      !uuidPattern.test(employeeId) ||
      typeof salaryAmount !== "number" ||
      !Number.isFinite(salaryAmount) ||
      salaryAmount <= 0 ||
      salaryAmount > maxSalaryAmount ||
      Math.abs(salaryAmount * 100 - Math.round(salaryAmount * 100)) > 0.000001 ||
      typeof currency !== "string" ||
      !/^[A-Za-z]{3}$/.test(currency.trim()) ||
      (suppliedUpdatedBy !== undefined &&
        suppliedUpdatedBy !== access.currentUser.user.id)
    ) {
      return NextResponse.json(
        {
          error:
            "Enter a valid employee, a positive salary amount with at most two decimal places, a three-letter currency code, and your own updater ID if provided.",
        },
        { status: 400 }
      );
    }

    const { data: employee, error: employeeError } = await access.admin
      .from("profiles")
      .select("id, team_id")
      .eq("id", employeeId)
      .eq("role", "employee")
      .maybeSingle();

    if (employeeError) {
      console.error("Salary employee validation error:", employeeError);
      return NextResponse.json(
        { error: "Unable to verify the selected employee." },
        { status: 500 }
      );
    }

    if (!employee) {
      return NextResponse.json(
        { error: "Select a valid employee account." },
        { status: 400 }
      );
    }

    if (
      access.allowedTeamIds &&
      (!employee.team_id || !access.allowedTeamIds.has(employee.team_id))
    ) {
      return NextResponse.json(
        { error: "This employee is outside your assigned HR teams." },
        { status: 403 }
      );
    }

    const { data: salary, error: salaryError } = await access.admin
      .from("employee_salaries")
      .upsert(
        {
          employee_id: employee.id,
          salary_amount: salaryAmount,
          currency: currency.trim().toUpperCase(),
          updated_by: access.currentUser.user.id,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "employee_id" }
      )
      .select("employee_id, salary_amount, currency, updated_by, updated_at")
      .single();

    if (salaryError) {
      console.error("Salary record save error:", salaryError);
      return NextResponse.json(
        { error: "Unable to save the salary record." },
        { status: 400 }
      );
    }

    return NextResponse.json({ salary }, { status: 200 });
  } catch (error) {
    console.error("Salary update request error:", error);
    return NextResponse.json(
      { error: "Unable to save the salary record. Check server logs." },
      { status: 500 }
    );
  }
}
