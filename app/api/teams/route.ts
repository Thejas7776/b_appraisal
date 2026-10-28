import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase-admin";

export async function GET() {
  try {
    const admin = createAdminClient();
    const [{ data: teams, error: teamsError }, { data: managers, error: managersError }] =
      await Promise.all([
        admin.from("teams").select("id, team_name").order("team_name"),
        admin
          .from("profiles")
          .select("id, full_name, team_id")
          .eq("role", "manager")
          .eq("employment_status", "active")
          .order("full_name"),
      ]);

    if (teamsError || managersError) {
      console.error("Registration options lookup error:", {
        teamsError,
        managersError,
      });
      return NextResponse.json(
        { error: "Unable to load teams and managers." },
        { status: 500 }
      );
    }

    return NextResponse.json({ teams, managers });
  } catch (error) {
    console.error("Team list error:", error);
    return NextResponse.json(
      { error: "Unable to load teams. Check the server configuration." },
      { status: 500 }
    );
  }
}
