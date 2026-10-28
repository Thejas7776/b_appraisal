
"use client";

import { useState } from "react";
import ActionButton from "@/components/ui/ActionButton";

type FeedbackFormProps = {
  onSubmit: (feedback: string) => void | Promise<void>;
  disabled?: boolean;
};

export default function FeedbackForm({
  onSubmit,
  disabled = false,
}: FeedbackFormProps) {
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const trimmedFeedback = feedback.trim();

    if (!trimmedFeedback) {
      setError("Please enter feedback before submitting.");
      return;
    }

    setLoading(true);

    try {
      await onSubmit(trimmedFeedback);
      setFeedback("");
    } catch {
      setError("Feedback could not be submitted. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <label
          htmlFor="appraisal-feedback"
          className="block text-sm font-medium text-slate-700"
        >
          Appraisal Feedback
        </label>

        <textarea
          id="appraisal-feedback"
          value={feedback}
          onChange={(event) => setFeedback(event.target.value)}
          placeholder="Describe performance, achievements, and areas for improvement..."
          rows={5}
          maxLength={5000}
          required
          disabled={disabled || loading}
          className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100"
        />

        <p className="text-right text-xs text-slate-500">
          {feedback.length}/5000 characters
        </p>
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}

      <ActionButton type="submit" disabled={disabled || loading}>
        {loading ? "Submitting..." : "Submit Feedback"}
      </ActionButton>
    </form>
  );
}
