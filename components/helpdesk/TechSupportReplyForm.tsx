"use client";

import { useState, type FormEvent } from "react";

export default function TechSupportReplyForm({
  ticketId,
}: {
  ticketId: string;
}) {
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function sendReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const reply = message.trim();

    if (!reply || sending) {
      return;
    }

    setSending(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch("/api/admin/tech-support/reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticketId, message: reply }),
      });

      const data = (await response.json()) as { error?: string };

      if (!response.ok) {
        throw new Error(data.error || "Unable to send the reply.");
      }

      setMessage("");
      setSuccess("Reply sent.");
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Unable to send the reply.",
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <form onSubmit={sendReply} className="mt-4 border-t border-slate-200 pt-4">
      <label
        htmlFor={`reply-${ticketId}`}
        className="block text-sm font-semibold text-slate-800"
      >
        Reply to requester
      </label>

      <textarea
        id={`reply-${ticketId}`}
        required
        maxLength={10000}
        rows={3}
        value={message}
        onChange={(event) => setMessage(event.target.value)}
        placeholder="Write your answer…"
        className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-950 outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-100"
      />

      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {error}
        </p>
      )}

      {success && (
        <p role="status" className="mt-2 text-sm text-green-700">
          {success}
        </p>
      )}

      <button
        type="submit"
        disabled={sending || !message.trim()}
        className="mt-3 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {sending ? "Sending…" : "Send reply"}
      </button>
    </form>
  );
}