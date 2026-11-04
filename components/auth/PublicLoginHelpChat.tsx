"use client";

import { useState, type FormEvent } from "react";

type ChatReply = {
  answer?: string;
  error?: string;
};

type LoginHelpFaq = {
  question: string;
  answer: string;
};

const loginHelpFaqs: LoginHelpFaq[] = [
  {
    question: "I can’t sign in with my company email. What should I check?",
    answer:
      "Check that you entered your company email correctly and that Caps Lock is off. If your account is inactive, contact HR.",
  },
  {
    question: "Who can create an HR, manager, or admin account?",
    answer:
      "Public registration is for employee accounts. An active admin creates HR and admin accounts. An active admin or HR user can create manager accounts for permitted teams.",
  },
  {
    question:
      "No active manager is listed for my team during signup. What should I do?",
    answer:
      "Choose your team first. If no active manager is available for that team, contact HR so they can configure the reporting manager.",
  },
  {
    question: "I forgot my password. How can I get help?",
    answer:
      "This app does not currently have a self-service password reset flow. Contact HR or an administrator for help. Never share your password or verification codes.",
  },
  {
    question: "I registered but still can’t access the app. What should I do?",
    answer:
      "Sign in with your company email and password. If your account is inactive or you still cannot sign in, contact HR or an administrator.",
  },
];

function normalizeQuestion(value: string) {
  return value.trim().toLowerCase();
}

export default function PublicLoginHelpChat() {
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [lastQuestion, setLastQuestion] = useState("");
  const [askedSuggestions, setAskedSuggestions] = useState<string[]>([]);
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  const remainingSuggestions = loginHelpFaqs.filter(
    (faq) => !askedSuggestions.includes(normalizeQuestion(faq.question)),
  );

  function showFaq(faq: LoginHelpFaq) {
    setLastQuestion(faq.question);
    setAnswer(faq.answer);
    setError("");
    setQuestion("");

    const asked = normalizeQuestion(faq.question);
    setAskedSuggestions((current) =>
      current.includes(asked) ? current : [...current, asked],
    );
  }

  async function askQuestion(text: string) {
    const trimmedQuestion = text.trim();

    if (!trimmedQuestion || sending) return;

    const matchingFaq = loginHelpFaqs.find(
      (faq) => normalizeQuestion(faq.question) === normalizeQuestion(trimmedQuestion),
    );

    if (matchingFaq) {
      showFaq(matchingFaq);
      return;
    }

    setSending(true);
    setError("");
    setAnswer("");
    setLastQuestion(trimmedQuestion);
    setQuestion("");

    try {
      const response = await fetch("/api/public/login-help", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: trimmedQuestion }),
      });

      const data = (await response.json()) as ChatReply;

      if (!response.ok) {
        throw new Error(data.error || "Could not get an answer.");
      }

      setAnswer(data.answer || "Please contact HR or your administrator.");
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Could not connect. Please try again.",
      );
    } finally {
      setSending(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void askQuestion(question);
  }

  return (
    <div className="fixed bottom-5 right-5 z-50">
      {open && (
        <section
          aria-label="Login help chat"
          className="mb-3 w-[min(22rem,calc(100vw-2.5rem))] rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold text-slate-950">
                Login and signup help
              </h2>
              <p className="text-xs text-slate-500">
                Choose a quick answer or ask another account question.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close login help chat"
              className="rounded-lg px-2 py-1 text-slate-500 hover:bg-slate-100"
            >
              ✕
            </button>
          </div>

          <div
            role="log"
            aria-live="polite"
            className="mt-4 max-h-64 space-y-3 overflow-y-auto rounded-xl bg-slate-50 p-3"
          >
            <p className="rounded-xl bg-white p-3 text-sm leading-5 text-slate-700">
              I can help with general sign-in and employee registration
              questions. Don’t enter your password or verification codes.
            </p>

            {lastQuestion && (
              <p className="ml-auto w-fit max-w-[90%] rounded-xl bg-blue-700 p-3 text-sm leading-5 text-white">
                {lastQuestion}
              </p>
            )}

            {sending && (
              <p className="text-sm text-slate-500">Getting an answer…</p>
            )}

            {answer && (
              <p className="whitespace-pre-wrap rounded-xl bg-white p-3 text-sm leading-5 text-slate-800">
                {answer}
              </p>
            )}

            {!sending && remainingSuggestions.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Suggested questions
                </p>

                {remainingSuggestions.map((faq) => (
                  <button
                    key={faq.question}
                    type="button"
                    onClick={() => showFaq(faq)}
                    className="block w-full rounded-lg border border-blue-100 bg-white px-3 py-2 text-left text-sm text-blue-900 hover:bg-blue-50"
                  >
                    {faq.question}
                  </button>
                ))}
              </div>
            )}
          </div>

          {error && (
            <p role="alert" className="mt-3 text-sm text-red-700">
              {error}
            </p>
          )}

          <form onSubmit={handleSubmit} className="mt-3 space-y-2">
            <label className="sr-only" htmlFor="public-login-help-question">
              Your login or signup question
            </label>

            <textarea
              id="public-login-help-question"
              required
              maxLength={1000}
              rows={2}
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder="What problem are you having?"
              className="w-full resize-y rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-950 outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-100"
            />

            <button
              type="submit"
              disabled={sending || !question.trim()}
              className="w-full rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {sending ? "Getting answer…" : "Ask"}
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        className="rounded-full bg-blue-700 px-5 py-3 text-sm font-semibold text-white shadow-lg hover:bg-blue-800"
      >
        {open ? "Close help" : "Login help"}
      </button>
    </div>
  );
}