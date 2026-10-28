"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import ActionButton from "@/components/ui/ActionButton";

export default function HrReviewForm({
  appraisalId,
}: {
  appraisalId: string;
}) {
  const router = useRouter();
  const [decision, setDecision] = useState<"approve" | "return">("approve");
  const [comments, setComments] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch("/api/hr/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ appraisalId, decision, comments }),
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to save the HR decision.");
      }

      router.refresh();
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Unable to save the HR decision."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-4 space-y-3">
      <label className="block text-sm font-medium text-slate-700">
        Final decision
        <select
          value={decision}
          onChange={(event) =>
            setDecision(event.target.value as "approve" | "return")
          }
          disabled={loading}
          className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
        >
          <option value="approve">Approve appraisal</option>
          <option value="return">Return to employee for changes</option>
        </select>
      </label>

      <label className="block text-sm font-medium text-slate-700">
        HR comments
        <textarea
          value={comments}
          onChange={(event) => setComments(event.target.value)}
          required
          minLength={3}
          maxLength={5000}
          rows={3}
          disabled={loading}
          className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
        />
      </label>

      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}

      <ActionButton type="submit" disabled={loading}>
        {loading ? "Saving..." : "Record HR decision"}
      </ActionButton>
    </form>
  );
}
