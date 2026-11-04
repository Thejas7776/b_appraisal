"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";

type HelpdeskRole = "employee" | "manager" | "hr" | "admin";

type Props = {
  role: HelpdeskRole;
};

type CreatedTicket = {
  ticket: {
    ticket_number: number;
    status: string;
    department: string;
  };
  assistantMessage: string;
  aiUsed: boolean;
  tokens: {
    input: number;
    output: number;
  } | null;
};

const roleQuestions: Record<HelpdeskRole, string[]> = {
  employee: [
    "How do I submit my self-assessment?",
    "How do I add or update an appraisal goal?",
    "How can I check my appraisal status?",
  ],
  manager: [
    "How do I review an employee’s appraisal?",
    "Why can’t I see one of my direct reports?",
    "How do I return an appraisal for changes?",
  ],
  hr: [
    "How do I create an appraisal cycle?",
    "How do I assign a manager to an employee?",
    "Why is an employee missing from my assigned teams?",
  ],
  admin: [
    "How do I create a company user account?",
    "How do I correct a user’s role or access?",
    "How do I troubleshoot a missing appraisal cycle?",
  ],
};

export default function HelpdeskTicketForm({ role }: Props) {
  const router = useRouter();
  const descriptionRef = useRef<HTMLTextAreaElement>(null);

  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<CreatedTicket | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    setResult(null);

    try {
      const response = await fetch("/api/helpdesk/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject, description }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Unable to submit your support request.");
        return;
      }

      setResult(data as CreatedTicket);
      setSubject("");
      setDescription("");
      router.refresh();
    } catch {
      setError("Could not connect to Helpdesk. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const aiSuggestedSolution = result?.ticket.status === "AI_SUGGESTED";

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <h2 className="text-lg font-semibold text-slate-950">
        Ask a question or report a problem
      </h2>
      <p className="mt-1 text-sm text-slate-600">
        Choose a suggested question or write your own.
      </p>

      <div className="mt-4">
        <p className="mb-2 text-sm font-medium text-slate-700">
          Suggested questions for your role
        </p>
        <div className="flex flex-wrap gap-2">
          {roleQuestions[role].map((question) => (
            <button
              key={question}
              type="button"
              onClick={() => {
                setSubject(question);
                setError("");
                descriptionRef.current?.focus();
              }}
              className="rounded-full border border-blue-200 bg-blue-50 px-3 py-2 text-left text-sm text-blue-900 transition hover:border-blue-400 hover:bg-blue-100"
            >
              {question}
            </button>
          ))}
        </div>
      </div>

      <p className="mt-4 text-sm text-slate-600">
        The AI checks approved company help articles. If it can’t confidently
        help, your ticket goes to the relevant human support team.
      </p>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <label className="block text-sm font-medium text-slate-700">
          Subject
          <input
            required
            minLength={3}
            maxLength={200}
            value={subject}
            onChange={(event) => setSubject(event.target.value)}
            placeholder="For example: I can’t submit my appraisal"
            className="mt-1.5 min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-950 outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-100"
          />
        </label>

        <label className="block text-sm font-medium text-slate-700">
          Describe your question or problem
          <textarea
            ref={descriptionRef}
            required
            minLength={10}
            maxLength={10000}
            rows={5}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Add details so the AI or support team can help."
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-950 outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-100"
          />
        </label>

        {error && (
          <p
            role="alert"
            className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
          >
            {error}
          </p>
        )}

        {result && (
          <div
            role="status"
            className="rounded-xl border border-blue-200 bg-blue-50 p-4"
          >
            <p className="font-semibold text-slate-950">
              Ticket #{result.ticket.ticket_number} created ·{" "}
              {result.ticket.department}
            </p>
            <p className="mt-1 text-sm font-medium text-blue-900">
              {aiSuggestedSolution
                ? "AI found a suggested solution"
                : "Sent to human support"}
            </p>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">
              {result.assistantMessage}
            </p>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="min-h-11 rounded-lg bg-blue-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? "Submitting…" : "Submit to Helpdesk"}
        </button>
      </form>
    </section>
  );
}
