"use client";

import { useState } from "react";
import ActionButton from "@/components/ui/ActionButton";

export default function CycleForm() {
  const [cycleName, setCycleName] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [submissionDeadline, setSubmissionDeadline] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);

    try {
      const response = await fetch("/api/hr/cycles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cycleName,
          startDate,
          endDate,
          submissionDeadline,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to create the cycle.");
      }

      setMessage(result.message);
      setCycleName("");
      setStartDate("");
      setEndDate("");
      setSubmissionDeadline("");
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Unable to create the cycle. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  const inputClass =
    "mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100";

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <label className="block text-sm font-medium text-slate-700">
        Cycle name
        <input
          required
          maxLength={120}
          value={cycleName}
          onChange={(event) => setCycleName(event.target.value)}
          placeholder="e.g. 2026 Annual Appraisal"
          className={inputClass}
        />
      </label>

      <div className="grid gap-4 sm:grid-cols-3">
        <label className="block text-sm font-medium text-slate-700">
          Start date
          <input
            required
            type="date"
            value={startDate}
            onChange={(event) => setStartDate(event.target.value)}
            className={inputClass}
          />
        </label>

        <label className="block text-sm font-medium text-slate-700">
          Submission deadline
          <input
            required
            type="date"
            value={submissionDeadline}
            onChange={(event) => setSubmissionDeadline(event.target.value)}
            className={inputClass}
          />
        </label>

        <label className="block text-sm font-medium text-slate-700">
          End date
          <input
            required
            type="date"
            value={endDate}
            onChange={(event) => setEndDate(event.target.value)}
            className={inputClass}
          />
        </label>
      </div>

      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {message && (
        <p role="status" className="text-sm text-green-800">{message}</p>
      )}

      <ActionButton type="submit" disabled={loading}>
        {loading ? "Creating..." : "Create cycle and assign appraisals"}
      </ActionButton>
    </form>
  );
}
