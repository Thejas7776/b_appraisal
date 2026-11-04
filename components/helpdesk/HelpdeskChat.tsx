"use client";

import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";

type HelpdeskRole = "employee" | "manager" | "hr" | "admin";
type AnswerSource = "quick-answer" | "ai";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
  solved?: boolean;
  ticketNumber?: number | string;
  source?: AnswerSource;
};

type Props = {
  role: HelpdeskRole;
};

type ChatResponse = {
  reply: string;
  solved: boolean;
  escalated: boolean;
  ticket?: {
    ticket_number: number | string;
  } | null;
  error?: string;
};

type SuggestedFaq = {
  question: string;
  answer: string;
};

const roleFaqs: Record<HelpdeskRole, SuggestedFaq[]> = {
  employee: [
    {
      question: "How do I submit my self-assessment?",
      answer:
        "Open your appraisal from the employee dashboard. Add or update your goals, update their progress, and write your self-assessment. Submit it before the deadline shown for the appraisal. If no appraisal appears, contact HR to check the appraisal cycle and your team assignment.",
    },
    {
      question: "What are the five self-assessment rating categories?",
      answer:
        "The categories are Work Quality, Productivity, Communication, Teamwork, and Discipline & Punctuality. Ratings use a 1-to-5 scale: 1 Unsatisfactory, 2 Needs Improvement, 3 Meets Expectations, 4 Exceeds Expectations, and 5 Outstanding.",
    },
    {
      question: "How can I check my appraisal status?",
      answer:
        "Your employee dashboard displays your appraisal status. If an appraisal is missing, contact HR to check the cycle, your team assignment, and your active account status.",
    },
    {
      question:
        "I submitted my self-assessment. Can I still edit it while it’s under review?",
      answer:
        "You can edit your self-assessment while it is in draft or returned for changes. It is locked during review.",
    },
    {
      question: "How do I update the progress on one of my goals?",
      answer:
        "Open your appraisal from the employee dashboard and update the goal progress while the appraisal is editable. It is locked during review.",
    },
    {
      question: "My appraisal isn’t on my dashboard. What should HR check?",
      answer:
        "Ask HR to check that the appraisal cycle exists, that you are active and assigned to a team in that cycle, and that you have an active manager in the same team.",
    },
  ],
  manager: [
    {
      question: "What ratings must I complete for an appraisal?",
      answer:
        "Complete ratings for Work Quality, Productivity, Communication, Teamwork, and Discipline & Punctuality. Ratings use a 1-to-5 scale: 1 Unsatisfactory, 2 Needs Improvement, 3 Meets Expectations, 4 Exceeds Expectations, and 5 Outstanding. You must also enter written feedback.",
    },
    {
      question: "How do I send an appraisal to HR?",
      answer:
        "After reviewing the employee’s self-assessment, complete all five ratings and enter written feedback. Then send the review to HR. You can also return it to the employee for changes.",
    },
    {
      question: "What should I do if a direct report is missing?",
      answer:
        "Ask HR to check that the employee is active, assigned to the correct team, and has an active manager in that same team.",
    },
    {
      question:
        "An employee submitted their self-assessment. When can I start my review?",
      answer:
        "You can review the appraisal after the employee submits their self-assessment.",
    },
    {
      question: "Do I need to write feedback before I send the review to HR?",
      answer:
        "Yes. Complete all five ratings and enter written feedback before sending the review to HR.",
    },
    {
      question: "The appraisal needs corrections. How do I return it?",
      answer:
        "Return the appraisal to the employee for changes. They can edit it and submit it again.",
    },
  ],
  hr: [
    {
      question:
        "What must be true before I include an employee in an appraisal cycle?",
      answer:
        "The employee must be active and belong to a team assigned to HR. The employee must also have an active manager in the same team.",
    },
    {
      question: "An employee is missing from a cycle. What should I check?",
      answer:
        "Check that the employee is active, belongs to a team assigned to HR, and has an active manager in that same team.",
    },
    {
      question: "Where do I manage employee team and manager assignments?",
      answer:
        "HR manages employee team and reporting-line assignments from the HR dashboard.",
    },
    {
      question: "What happens after HR approves an appraisal?",
      answer:
        "Approval moves the appraisal to admin review. HR can also return an appraisal for changes.",
    },
    {
      question: "Can I include an inactive employee in an appraisal cycle?",
      answer:
        "No. Appraisal cycles are for active employees in teams assigned to HR.",
    },
    {
      question:
        "An employee doesn’t have an active manager in their team. What should I do?",
      answer:
        "Update the employee’s reporting-line assignment from the HR dashboard. The employee needs an active manager in the same team to be included in a cycle.",
    },
    {
      question:
        "After reviewing the manager’s ratings and feedback, what decisions can I make?",
      answer:
        "You can approve the appraisal to move it to admin review, or return it for changes.",
    },
  ],
  admin: [
    {
      question: "Who can create HR and manager accounts?",
      answer:
        "An active admin can create HR accounts. An active admin or HR user can create manager accounts for permitted teams.",
    },
    {
      question: "How do I handle an account with an incorrect role?",
      answer:
        "An authorized admin should review and correct the role through the approved account-management process. Users should not share passwords or change their own roles.",
    },
    {
      question: "Which roles can use the Helpdesk?",
      answer:
        "Active employees, managers, HR users, and admins can use the Helpdesk.",
    },
    {
      question:
        "An employee wants to register as a manager on the signup page. What should I tell them?",
      answer:
        "Public signup is for employee accounts. An authorized admin or HR user creates manager accounts for permitted teams.",
    },
    {
      question: "Can a user change their own role?",
      answer:
        "No. Users cannot change their own role. An authorized admin must review and correct an account with the wrong role.",
    },
    {
      question: "An appraisal cycle is missing. Which team should check it?",
      answer:
        "Ask HR to check whether the cycle exists and includes active employees in HR-assigned teams.",
    },
  ],
};

function normalizeQuestion(value: string) {
  return value.trim().toLowerCase();
}

export default function HelpdeskChat({ role }: Props) {
  const router = useRouter();
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [question, setQuestion] = useState("");
  const [pendingQuestion, setPendingQuestion] = useState("");
  const [askedSuggestions, setAskedSuggestions] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const availableFaqs = roleFaqs[role].filter(
    (faq) => !askedSuggestions.includes(normalizeQuestion(faq.question)),
  );

  function answerSuggestedQuestion(faq: SuggestedFaq) {
    if (sending) return;

    const userMessage: ChatMessage = {
      role: "user",
      content: faq.question,
    };

    const assistantMessage: ChatMessage = {
      role: "assistant",
      content: faq.answer,
      source: "quick-answer",
    };

    setMessages((current) =>
      [...current, userMessage, assistantMessage].slice(-20),
    );

    const askedQuestion = normalizeQuestion(faq.question);
    setAskedSuggestions((current) =>
      current.includes(askedQuestion)
        ? current
        : [...current, askedQuestion],
    );

    setQuestion("");
    setError("");
    inputRef.current?.focus();
  }

  async function sendQuestion(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();

    const text = question.trim();
    if (!text || sending) return;

    const userMessage: ChatMessage = {
      role: "user",
      content: text,
    };

    const recentMessages = messages.slice(-10).map(({ role, content }) => ({
      role,
      content,
    }));

    setSending(true);
    setPendingQuestion(text);
    setError("");

    try {
      const response = await fetch("/api/helpdesk/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [...recentMessages, userMessage],
        }),
      });

      const data = (await response.json()) as ChatResponse;

      if (!response.ok) {
        throw new Error(data.error || "Unable to send your question.");
      }

      const assistantMessage: ChatMessage = {
        role: "assistant",
        content: data.reply,
        solved: data.solved,
        ticketNumber: data.ticket?.ticket_number,
        source: data.solved ? "ai" : undefined,
      };

      setMessages((current) =>
        [...current, userMessage, assistantMessage].slice(-20),
      );

      const askedQuestion = normalizeQuestion(text);
      if (
        roleFaqs[role].some(
          (faq) => normalizeQuestion(faq.question) === askedQuestion,
        )
      ) {
        setAskedSuggestions((current) =>
          current.includes(askedQuestion)
            ? current
            : [...current, askedQuestion],
        );
      }

      setQuestion("");

      if (data.escalated) {
        router.refresh();
      }
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Could not connect to Helpdesk. Please try again.",
      );
    } finally {
      setSending(false);
      setPendingQuestion("");
      inputRef.current?.focus();
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void sendQuestion();
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <h2 className="text-lg font-semibold text-slate-950">
        Helpdesk
      </h2>

      <p className="mt-1 text-sm text-slate-600">
        Choose a suggested question for a quick approved answer, or type your
        own question for AI support.
      </p>

      <div
        role="log"
        aria-live="polite"
        aria-label="Helpdesk conversation"
        className="mt-5 max-h-[440px] min-h-48 space-y-4 overflow-y-auto rounded-xl bg-slate-50 p-4"
      >
        {messages.length === 0 && !pendingQuestion && (
          <p className="text-sm text-slate-700">
            Hi! What can I help you with?
          </p>
        )}

        {messages.map((message, index) => (
          <div
            key={`${index}-${message.role}`}
            className={`flex ${
              message.role === "user" ? "justify-end" : "justify-start"
            }`}
          >
            <div
              className={`max-w-[90%] rounded-2xl px-4 py-3 ${
                message.role === "user"
                  ? "bg-blue-700 text-white"
                  : "border border-slate-200 bg-white text-slate-800"
              }`}
            >
              {message.role === "assistant" && (
                <p className="mb-1 text-xs font-semibold text-blue-800">
                  {message.source === "quick-answer"
                    ? "Quick answer · Approved guidance"
                    : message.solved
                      ? "AI answer"
                      : message.ticketNumber
                        ? `Human support · Ticket #${message.ticketNumber}`
                        : "Blanco Helpdesk"}
                </p>
              )}

              <p className="whitespace-pre-wrap text-sm leading-6">
                {message.content}
              </p>
            </div>
          </div>
        ))}

        {!pendingQuestion && (
          <div className="pt-2">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
              Suggested questions for your role
            </p>

            {availableFaqs.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {availableFaqs.map((faq) => (
                  <button
                    key={faq.question}
                    type="button"
                    onClick={() => answerSuggestedQuestion(faq)}
                    className="rounded-full border border-blue-200 bg-white px-3 py-2 text-left text-sm text-blue-900 hover:bg-blue-50"
                  >
                    {faq.question}
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500">
                You’ve tried all the suggested questions. You can type another
                question above.
              </p>
            )}
          </div>
        )}

        {pendingQuestion && (
          <>
            <div className="flex justify-end">
              <div className="max-w-[90%] rounded-2xl bg-blue-700 px-4 py-3 text-white">
                <p className="whitespace-pre-wrap text-sm leading-6">
                  {pendingQuestion}
                </p>
              </div>
            </div>

            <p className="text-sm text-slate-500">
              Checking approved help articles…
            </p>
          </>
        )}
      </div>

      {error && (
        <p
          role="alert"
          className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </p>
      )}

      <form onSubmit={sendQuestion} className="mt-4 flex items-end gap-3">
        <label className="sr-only" htmlFor="helpdesk-question">
          Your question
        </label>

        <textarea
          id="helpdesk-question"
          ref={inputRef}
          required
          minLength={1}
          maxLength={5000}
          rows={2}
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Type your question…"
          className="min-h-12 flex-1 resize-y rounded-xl border border-slate-300 px-4 py-3 text-sm text-slate-950 outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-100"
        />

        <button
          type="submit"
          disabled={sending || !question.trim()}
          className="min-h-12 rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {sending ? "Sending…" : "Send"}
        </button>
      </form>

      <p className="mt-2 text-xs text-slate-500">
        Press Enter to send. Press Shift+Enter for a new line.
      </p>
    </section>
  );
}
