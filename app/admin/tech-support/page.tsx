import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase-admin";
import { getAuthenticatedProfile } from "@/lib/server-auth";

import DashboardLayout from "@/components/layout/DashboardLayout";
import DashboardPage from "@/components/layout/DashboardPage";
import SectionCard from "@/components/dashboard/SectionCard";
import TechSupportReplyForm from "@/components/helpdesk/TechSupportReplyForm";

type HelpdeskTicket = {
  id: string;
  ticket_number: number | string;
  requester_id: string;
  requester_role: string;
  subject: string;
  description: string;
  department: string;
  priority: string;
  status: string;
  created_at: string;
};

type RequesterProfile = {
  id: string;
  full_name: string;
};

export default async function TechSupportPage() {
  const currentUser = await getAuthenticatedProfile();

  if (
    !currentUser ||
    currentUser.profile.role !== "admin" ||
    currentUser.profile.employment_status !== "active"
  ) {
    redirect("/login");
  }

  const admin = createAdminClient();

  const { data: ticketData, error: ticketError } = await admin
    .from("helpdesk_tickets")
    .select(
      "id, ticket_number, requester_id, requester_role, subject, description, department, priority, status, created_at",
    )
    .order("created_at", { ascending: false });

  if (ticketError) {
    console.error("Tech Support ticket loading error:", ticketError);
    throw new Error("Unable to load Helpdesk tickets.");
  }

  const tickets = (ticketData ?? []) as HelpdeskTicket[];
  const requesterIds = [...new Set(tickets.map((ticket) => ticket.requester_id))];

  let requesterProfiles: RequesterProfile[] = [];

  if (requesterIds.length > 0) {
    const { data, error } = await admin
      .from("profiles")
      .select("id, full_name")
      .in("id", requesterIds);

    if (error) {
      console.error("Tech Support requester loading error:", error);
      throw new Error("Unable to load ticket requester details.");
    }

    requesterProfiles = (data ?? []) as RequesterProfile[];
  }

  const requesterNames = new Map(
    requesterProfiles.map((profile) => [profile.id, profile.full_name]),
  );

  return (
    <DashboardLayout title="Tech Support" role="admin">
      <DashboardPage
        title="Tech Support"
        description="Review submitted tickets and help the people who reported them."
      >
        <SectionCard
          title={`All tickets (${tickets.length})`}
          description="Newest tickets appear first."
        >
          {tickets.length === 0 ? (
            <p className="text-sm text-slate-600">
              No Helpdesk tickets have been submitted yet.
            </p>
          ) : (
            <div className="space-y-4">
              {tickets.map((ticket) => (
                <article
                  key={ticket.id}
                  className="rounded-xl border border-slate-200 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">
                        Ticket #{ticket.ticket_number} · {ticket.department}
                      </p>

                      <h2 className="mt-1 font-semibold text-slate-950">
                        {ticket.subject}
                      </h2>

                      <p className="mt-2 text-sm text-slate-600">
                        From {requesterNames.get(ticket.requester_id) ?? "User"}{" "}
                        ({ticket.requester_role})
                      </p>

                      <p className="mt-1 text-sm text-slate-500">
                        Submitted {new Date(ticket.created_at).toLocaleString()}
                      </p>
                    </div>

                    <div className="flex gap-2 text-xs font-semibold">
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-700">
                        {ticket.priority}
                      </span>
                      <span className="rounded-full bg-blue-50 px-3 py-1 text-blue-800">
                        {ticket.status.replaceAll("_", " ")}
                      </span>
                    </div>
                  </div>

                  <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                    {ticket.description}
                  </p>

                  <TechSupportReplyForm ticketId={ticket.id} />
                </article>
              ))}
            </div>
          )}
        </SectionCard>
      </DashboardPage>
    </DashboardLayout>
  );
}