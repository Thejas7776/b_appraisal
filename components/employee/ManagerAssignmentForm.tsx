"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import ActionButton from "@/components/ui/ActionButton";

type ManagerAssignmentFormProps = {
  employeeId: string;
  currentManagerId: string | null;
  managers: { id: string; full_name: string }[];
};

export default function ManagerAssignmentForm({
  employeeId,
  currentManagerId,
  managers,
}: ManagerAssignmentFormProps) {
  const router = useRouter();
  const [managerId, setManagerId] = useState(currentManagerId ?? "");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);

    try {
      const response = await fetch("/api/hr/assignments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ employeeId, managerId }),
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to assign this manager.");
      }

      setMessage(result.message);
      router.refresh();
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Unable to assign this manager."
      );
    } finally {
      setLoading(false);
    }
  }

  if (!managers.length) {
    return (
      <p className="text-sm text-amber-700">
        No active managers are available for this team. Add a manager first.
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2 sm:flex-row">
      <label className="sr-only" htmlFor={`manager-${employeeId}`}>
        Reporting manager
      </label>
      <select
        id={`manager-${employeeId}`}
        required
        value={managerId}
        onChange={(event) => setManagerId(event.target.value)}
        disabled={loading}
        className="min-h-11 min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
      >
        <option value="">Select a manager</option>
        {managers.map((manager) => (
          <option key={manager.id} value={manager.id}>
            {manager.full_name}
          </option>
        ))}
      </select>
      <ActionButton type="submit" disabled={loading}>
        {loading ? "Saving..." : "Assign manager"}
      </ActionButton>
      {error && <span role="alert" className="text-sm text-red-700">{error}</span>}
      {message && <span role="status" className="text-sm text-green-700">{message}</span>}
    </form>
  );
}
