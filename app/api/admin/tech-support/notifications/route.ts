import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase-admin";
import { getAuthenticatedProfile } from "@/lib/server-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const currentUser = await getAuthenticatedProfile();

  if (!currentUser) {
    return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  }

  if (
    currentUser.profile.role !== "admin" ||
    currentUser.profile.employment_status !== "active"
  ) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const admin = createAdminClient();
  const [latestTicketResult, openTicketCountResult] = await Promise.all([
    admin
      .from("helpdesk_tickets")
      .select("id, ticket_number, subject")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    admin
      .from("helpdesk_tickets")
      .select("id", { count: "exact", head: true })
      .in("status", [
        "NEW",
        "AI_PROCESSING",
        "AI_SUGGESTED",
        "OPEN",
        "ASSIGNED",
      ]),
  ]);

  if (latestTicketResult.error || openTicketCountResult.error) {
    console.error("Admin ticket notification lookup failed:", {
      latestTicketError: latestTicketResult.error,
      countError: openTicketCountResult.error,
    });
    return NextResponse.json(
      { error: "Unable to check for new tickets." },
      { status: 500 },
    );
  }

  return NextResponse.json(
    {
      ticket: latestTicketResult.data ?? null,
      openCount: openTicketCountResult.count ?? 0,
    },
    { headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}
