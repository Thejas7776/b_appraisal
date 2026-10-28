"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import ActionButton from "@/components/ui/ActionButton";

type Goal = {
  id: string;
  goal_title: string;
  goal_description: string | null;
  target_value: number | null;
  achieved_value: number | null;
  measurement_unit: string | null;
  employee_comments: string | null;
  status: string;
};

type EmployeeAppraisalProps = {
  appraisalId: string;
  status: string;
  selfAssessment: string | null;
  selfRatings: Record<string, number> | null;
  goals: Goal[];
  editable: boolean;
};

const inputClass =
  "mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100";

export default function EmployeeAppraisal({
  appraisalId,
  status,
  selfAssessment,
  selfRatings,
  goals,
  editable,
}: EmployeeAppraisalProps) {
  const router = useRouter();
  const [assessment, setAssessment] = useState(selfAssessment ?? "");
  const ratingCategories = [
  { key: "quality_of_work", label: "Quality of Work" },
  { key: "productivity", label: "Productivity and Efficiency" },
  { key: "deadlines", label: "Meeting Deadlines" },
  { key: "technical_skills", label: "Job Knowledge and Technical Skills" },
  { key: "communication", label: "Communication Skills" },
  { key: "teamwork", label: "Teamwork and Collaboration" },
  { key: "problem_solving", label: "Problem-Solving Ability" },
  { key: "initiative", label: "Initiative and Ownership" },
  { key: "adaptability", label: "Adaptability and Learning" },
  { key: "attendance", label: "Attendance and Punctuality" },
];

const [ratings, setRatings] = useState<Record<string, number>>(
  selfRatings ?? {}
);
  const [goalTitle, setGoalTitle] = useState("");
  const [goalDescription, setGoalDescription] = useState("");
  const [targetValue, setTargetValue] = useState("");
  const [measurementUnit, setMeasurementUnit] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function sendRequest(
    url: string,
    method: "POST" | "PATCH",
    body: Record<string, unknown>
  ) {
    const response = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "Unable to save appraisal changes.");
    }

    return result;
  }

  async function addGoal(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);

    try {
      const result = await sendRequest("/api/employee/goals", "POST", {
        appraisalId,
        goalTitle,
        goalDescription,
        targetValue,
        measurementUnit,
      });
      setMessage(result.message);
      setGoalTitle("");
      setGoalDescription("");
      setTargetValue("");
      setMeasurementUnit("");
      router.refresh();
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Unable to add this goal."
      );
    } finally {
      setLoading(false);
    }
  }

  async function updateGoal(
    event: React.FormEvent<HTMLFormElement>,
    goal: Goal
  ) {
    event.preventDefault();
    setError("");
    setMessage("");
    const formData = new FormData(event.currentTarget);
    setLoading(true);

    try {
      const result = await sendRequest("/api/employee/goals", "PATCH", {
        goalId: goal.id,
        achievedValue: formData.get("achieved_value"),
        employeeComments: formData.get("employee_comments"),
      });
      setMessage(result.message);
      router.refresh();
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Unable to update this goal."
      );
    } finally {
      setLoading(false);
    }
  }

  async function saveAssessment(submit: boolean) {
    setError("");
    setMessage("");
    setLoading(true);

    try {
      const result = await sendRequest(
        `/api/employee/appraisals/${appraisalId}`,
        "PATCH",
        {
  selfAssessment: assessment,
  selfRatings: ratings,
  submit,
}
      );
      setMessage(result.message);
      router.refresh();
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Unable to save your self-assessment."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      {error && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-800">
          {message}
        </p>
      )}


      <section className="rounded-xl border border-slate-200 bg-white p-5">
  <h2 className="text-lg font-semibold text-slate-900">
    My Self-Ratings
  </h2>
  <p className="mt-1 text-sm text-slate-600">
    Rate your performance honestly for this appraisal period.
  </p>

  <div className="mt-5 space-y-5">
    {ratingCategories.map((category) => (
      <fieldset
        key={category.key}
        className="border-b border-slate-100 pb-4 last:border-0"
      >
        <legend className="text-sm font-medium text-slate-800">
          {category.label}
        </legend>

        <div className="mt-3 grid grid-cols-5 gap-2">
          {[1, 2, 3, 4, 5].map((value) => (
            <label
              key={value}
              className={`flex cursor-pointer flex-col items-center rounded-lg border p-2 text-sm transition ${
                ratings[category.key] === value
                  ? "border-blue-600 bg-blue-50 text-blue-700"
                  : "border-slate-200 hover:border-blue-300"
              }`}
            >
              <input
                type="radio"
                name={category.key}
                value={value}
                checked={ratings[category.key] === value}
                disabled={!editable || loading}
                onChange={() =>
                  setRatings((previous) => ({
                    ...previous,
                    [category.key]: value,
                  }))
                }
                className="mb-1 accent-blue-600"
              />
              <span className="font-semibold">{value}</span>
            </label>
          ))}
        </div>
      </fieldset>
    ))}
  </div>

  <p className="mt-4 text-xs text-slate-500">
    1 = Unsatisfactory · 2 = Needs Improvement · 3 = Meets Expectations
    · 4 = Exceeds Expectations · 5 = Outstanding
  </p>

  <p className="mt-3 text-sm font-medium text-slate-700">
    Average self-rating:{" "}
    {Object.keys(ratings).length === ratingCategories.length
      ? (
          ratingCategories.reduce(
            (total, category) => total + (ratings[category.key] ?? 0),
            0
          ) / ratingCategories.length
        ).toFixed(2)
      : "Complete all 10 ratings"}
  </p>
</section>
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <label
          htmlFor="self-assessment"
          className="block text-lg font-semibold text-slate-900"
          
        >
          Self-assessment
        </label>
        <p className="mt-1 text-sm text-slate-600">
          Summarize your achievements, challenges, and development goals.
        </p>
        <textarea
          id="self-assessment"
          value={assessment}
          onChange={(event) => setAssessment(event.target.value)}
          rows={7}
          maxLength={10000}
          disabled={!editable || loading}
          className={inputClass}
        />
        <p className="mt-1 text-right text-xs text-slate-500">
          {assessment.length}/10000
        </p>
        {editable && (
          <div className="mt-4 flex flex-wrap gap-3">
            <ActionButton
              type="button"
              variant="secondary"
              disabled={loading || !assessment.trim()}
              onClick={() => void saveAssessment(false)}
            >
              Save draft
            </ActionButton>
            <ActionButton
              type="button"
              disabled={loading}
              onClick={() => void saveAssessment(true)}
            >
              {loading ? "Saving..." : "Submit self-assessment"}
            </ActionButton>
          </div>
        )}
        {!editable && status !== "approved" && (
          <p className="mt-3 text-sm text-amber-800">
            Your self-assessment is locked while it is under review.
          </p>
        )}
      </section>
    </div>
  );
}
