import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase-admin";
import { getAuthenticatedProfile } from "@/lib/server-auth";

export async function POST(request: Request) {
  const currentUser = await getAuthenticatedProfile();

  if (
    !currentUser ||
    currentUser.profile.role !== "admin" ||
    currentUser.profile.employment_status !== "active"
  ) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  if (
    typeof body !== "object" ||
    body === null ||
    !("ticketId" in body) ||
    !("message" in body)
  ) {
    return NextResponse.json(
      { error: "A ticket and reply are required." },
      { status: 400 },
    );
  }

  const ticketId = body.ticketId;
  const message = body.message;

  if (
    typeof ticketId !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      ticketId,
    ) ||
    typeof message !== "string" ||
    message.trim().length === 0 ||
    message.trim().length > 10000
  ) {
    return NextResponse.json(
      { error: "Check the ticket ID and reply text." },
      { status: 400 },
    );
  }

  const admin = createAdminClient();

  const { data: ticket, error: ticketError } = await admin
    .from("helpdesk_tickets")
    .select("id, status")
    .eq("id", ticketId)
    .maybeSingle();

  if (ticketError) {
    console.error("Tech Support ticket lookup error:", ticketError);
    return NextResponse.json(
      { error: "Unable to find that ticket." },
      { status: 500 },
    );
  }

  if (!ticket) {
    return NextResponse.json({ error: "Ticket not found." }, { status: 404 });
  }

  if (ticket.status === "CLOSED") {
    return NextResponse.json(
      { error: "This ticket is closed and cannot receive a reply." },
      { status: 409 },
    );
  }

  const { error: messageError } = await admin.from("helpdesk_messages").insert({
    ticket_id: ticket.id,
    author_id: currentUser.user.id,
    author_type: "support",
    body: message.trim(),
    is_internal: false,
  });

  if (messageError) {
    console.error("Tech Support reply error:", messageError);
    return NextResponse.json(
      { error: "Unable to save the reply." },
      { status: 500 },
    );
  }

  const updates = await Promise.all([
    admin
      .from("helpdesk_tickets")
      .update({ status: "IN_PROGRESS", updated_at: new Date().toISOString() })
      .eq("id", ticket.id)
      .neq("status", "CLOSED"),

    admin.from("helpdesk_ticket_events").insert({
      ticket_id: ticket.id,
      actor_id: currentUser.user.id,
      event_type: "support_reply_sent",
      details: {},
    }),
  ]);

  const updateErrors = updates.map((result) => result.error).filter(Boolean);

  if (updateErrors.length > 0) {
    console.error("Tech Support reply follow-up errors:", updateErrors);
  }

  return NextResponse.json({ success: true });
}