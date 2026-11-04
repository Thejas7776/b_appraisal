"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import RatingSelector from "@/components/appraisal/RatingSelector";
import ActionButton from "@/components/ui/ActionButton";

type ManagerReviewFormProps = {
  appraisalId: string;
  initialRating: number | null;
  initialFeedback: string;
};

export default function ManagerReviewForm({
  appraisalId,
  initialRating,
  initialFeedback,
}: ManagerReviewFormProps) {
  const router = useRouter();
const ratingCategories = [
  { key: "quality_of_work", label: "Work Quality" },
  { key: "productivity", label: "Productivity" },
  { key: "communication", label: "Communication" },
  { key: "teamwork", label: "Teamwork" },
  { key: "attendance", label: "Discipline & Punctuality" },
];

const [ratings, setRatings] = useState<Record<string, number>>({});
  const [feedback, setFeedback] = useState(initialFeedback);
  const [decision, setDecision] = useState<"forward" | "return">("forward");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

  if (ratingCategories.some((category) => !ratings[category.key])) {
  setError("Please complete all five performance ratings.");
  return;
}

    setLoading(true);

    try {
      const response = await fetch("/api/manager/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ appraisalId, ratings, feedback, decision }),
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to submit this review.");
      }

      router.refresh();
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Unable to submit this review."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-3 space-y-3">
      <div className="space-y-3">
  {ratingCategories.map((category) => (
    <div key={category.key}>
      <p className="mb-2 text-sm font-medium text-slate-700">
        {category.label}
      </p>
      <RatingSelector
        value={ratings[category.key] ?? null}
        onChange={(value) =>
          setRatings((previous) => ({
            ...previous,
            [category.key]: value,
          }))
        }
        disabled={loading}
      />
    </div>
  ))}
</div>
      <label className="block text-sm font-medium text-slate-700">
        Manager feedback
        <textarea
          value={feedback}
          onChange={(event) => setFeedback(event.target.value)}
          required
          minLength={3}
          maxLength={5000}
          rows={4}
          disabled={loading}
          className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
        />
      </label>

      <label className="block text-sm font-medium text-slate-700">
        Decision
        <select
          value={decision}
          onChange={(event) =>
            setDecision(event.target.value as "forward" | "return")
          }
          disabled={loading}
          className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
        >
          <option value="forward">Send to HR for final review</option>
          <option value="return">Return to employee for changes</option>
        </select>
      </label>

      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}

      <ActionButton type="submit" disabled={loading}>
        {loading ? "Saving..." : "Submit manager review"}
      </ActionButton>
    </form>
  );
}
