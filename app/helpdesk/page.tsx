import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase-admin";
import { getAuthenticatedProfile } from "@/lib/server-auth";
import DashboardLayout from "@/components/layout/DashboardLayout";
import DashboardPage from "@/components/layout/DashboardPage";
import HelpdeskChat from "@/components/helpdesk/HelpdeskChat";

type HelpdeskTicket = {
  id: string;
  ticket_number: number;
  subject: string;
  department: string;
  priority: string;
  status: string;
  created_at: string;
};

type HelpdeskMessage = {
  id: string;
  ticket_id: string;
  author_id: string | null;
  author_type: "user" | "support" | "ai" | "system";
  body: string;
  created_at: string;
};

function messageAuthor(
  message: HelpdeskMessage,
  currentUserId: string,
): string {
  if (message.author_id === currentUserId) return "You";
  if (message.author_type === "support") return "Tech Support";
  if (message.author_type === "ai") return "Blanco AI";
  if (message.author_type === "system") return "Helpdesk";
  return "Requester";
}

export default async function HelpdeskPage() {
  const currentUser = await getAuthenticatedProfile();

  if (!currentUser || currentUser.profile.employment_status !== "active") {
    redirect("/login");
  }

  const admin = createAdminClient();

  let query = admin
    .from("helpdesk_tickets")
    .select(
      "id, ticket_number, subject, department, priority, status, created_at",
    )
    .order("created_at", { ascending: false })
    .limit(100);

  if (currentUser.profile.role !== "admin") {
    const { data: memberships, error: membershipError } = await admin
      .from("helpdesk_support_members")
      .select("department")
      .eq("profile_id", currentUser.user.id)
      .eq("active", true);

    if (membershipError) {
      console.error("Helpdesk access lookup failed:", membershipError);
      throw new Error("Unable to load Helpdesk access.");
    }

    const departments = (memberships ?? []).map((item) => item.department);
    const filters = [
      `requester_id.eq.${currentUser.user.id}`,
      `assigned_to.eq.${currentUser.user.id}`,
    ];

    if (departments.length > 0) {
      filters.push(`department.in.(${departments.join(",")})`);
    }

    query = query.or(filters.join(","));
  }

  const { data, error } = await query;

  if (error) {
    console.error("Helpdesk ticket lookup failed:", error);
    throw new Error("Unable to load Helpdesk tickets.");
  }

  const tickets = (data ?? []) as HelpdeskTicket[];
  let messages: HelpdeskMessage[] = [];

  if (tickets.length > 0) {
    const { data: messageData, error: messageError } = await admin
      .from("helpdesk_messages")
      .select("id, ticket_id, author_id, author_type, body, created_at")
      .in(
        "ticket_id",
        tickets.map((ticket) => ticket.id),
      )
      .eq("is_internal", false)
      .order("created_at", { ascending: true });

    if (messageError) {
      console.error("Helpdesk message lookup failed:", messageError);
      throw new Error("Unable to load ticket conversations.");
    }

    messages = (messageData ?? []) as HelpdeskMessage[];
  }

  const messagesByTicket = new Map<string, HelpdeskMessage[]>();

  for (const message of messages) {
    const ticketMessages = messagesByTicket.get(message.ticket_id) ?? [];
    ticketMessages.push(message);
    messagesByTicket.set(message.ticket_id, ticketMessages);
  }

  return (
    <DashboardLayout
      title="Helpdesk"
      role={currentUser.profile.role}
      showHelpdeskWidget={false}
    >
      <DashboardPage
        title="Helpdesk"
        description="Ask a support question, get an AI suggestion, or follow up with the human support team."
      >
        <HelpdeskChat role={currentUser.profile.role} />

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="text-lg font-semibold text-slate-950">Your tickets</h2>
          <p className="mt-1 text-sm text-slate-600">
            Your tickets and their public replies appear here.
          </p>

          {tickets.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-slate-300 p-8 text-center">
              <h3 className="font-semibold text-slate-900">No tickets yet</h3>
              <p className="mt-2 text-sm text-slate-600">
                Submit a question above to start a Helpdesk ticket.
              </p>
            </div>
          ) : (
            <div className="mt-6 space-y-4">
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
                      <h3 className="mt-1 font-semibold text-slate-950">
                        {ticket.subject}
                      </h3>
                      <p className="mt-2 text-sm text-slate-600">
                        Created {new Date(ticket.created_at).toLocaleString()}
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

                  <div className="mt-4 space-y-3 border-t border-slate-200 pt-4">
                    <h4 className="text-sm font-semibold text-slate-800">
                      Conversation
                    </h4>

                    {(messagesByTicket.get(ticket.id) ?? []).length === 0 ? (
                      <p className="text-sm text-slate-500">
                        No replies yet.
                      </p>
                    ) : (
                      (messagesByTicket.get(ticket.id) ?? []).map((message) => (
                        <div
                          key={message.id}
                          className="rounded-lg bg-slate-50 p-3"
                        >
                          <div className="flex flex-wrap justify-between gap-2">
                            <p className="text-xs font-semibold text-blue-800">
                              {messageAuthor(message, currentUser.user.id)}
                            </p>
                            <p className="text-xs text-slate-500">
                              {new Date(message.created_at).toLocaleString()}
                            </p>
                          </div>
                          <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                            {message.body}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </DashboardPage>
    </DashboardLayout>
  );
}
