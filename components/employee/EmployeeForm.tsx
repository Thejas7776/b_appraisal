
"use client";

import { useState } from "react";
import FormField from "@/components/ui/FormField";
import ActionButton from "@/components/ui/ActionButton";

type UserRole = "admin" | "hr" | "manager" | "employee";

type EmployeeFormProps = Readonly<{
  teams: { id: string; team_name: string }[];
  managers: { id: string; full_name: string; team_id: string }[];
  isAdmin: boolean;
}>;

const roles: { value: UserRole; label: string }[] = [
  { value: "admin", label: "Admin" },
  { value: "hr", label: "HR" },
  { value: "manager", label: "Manager" },
  { value: "employee", label: "Employee" },
];

export default function EmployeeForm({
  teams,
  managers,
  isAdmin,
}: EmployeeFormProps) {
  const [employeeCode, setEmployeeCode] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [role, setRole] = useState<UserRole>("employee");
  const [teamId, setTeamId] = useState("");
  const [managerId, setManagerId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const selectClassName =
    "min-h-12 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-3 text-base outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-slate-100";

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (role !== "admin" && !teamId) {
      setError("Please select a team.");
      return;
    }

    if (role === "employee" && !managerId) {
      setError("Please select a reporting manager for this employee.");
      return;
    }

    if (!employeeCode.trim() || !fullName.trim() || !email.trim()) {
      setError("Please complete all required fields.");
      return;
    }

    if (password.length < 8 || password.length > 128) {
      setError("Choose a password between 8 and 128 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("The passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/hr/users", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          employee_code: employeeCode.trim(),
          full_name: fullName.trim(),
          email: email.trim().toLowerCase(),
          password,
          role,
          team_id: role === "admin" ? null : teamId,
          manager_id: role === "employee" ? managerId : null,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to create this account.");
      }

      setMessage(result.message || "Account created. The user can now sign in.");
      setPassword("");
      setConfirmPassword("");
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Unable to submit the user details. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="w-full min-w-0 space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
        <div className="mb-6">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-700">
            Blanco · People & Performance
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
            Add Company User
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            Enter the company details and assign the appropriate access role.
          </p>
        </div>

        <div className="space-y-5">
          <FormField
            label="Full name"
            name="full_name"
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            placeholder="Enter full name"
            required
            maxLength={150}
            autoComplete="name"
          />

          <FormField
            label="Employee ID"
            name="employee_code"
            value={employeeCode}
            onChange={(event) => setEmployeeCode(event.target.value)}
            placeholder="e.g. BLD001"
            required
            maxLength={50}
            autoComplete="off"
          />

          <FormField
            label="Company email"
            name="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="name@company.com"
            required
            maxLength={254}
            autoComplete="email"
          />

          <FormField
            label="Password"
            name="password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Create a password"
            required
            minLength={8}
            maxLength={128}
            autoComplete="new-password"
          />

          <FormField
            label="Confirm password"
            name="confirm_password"
            type="password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            placeholder="Re-enter the password"
            required
            minLength={8}
            maxLength={128}
            autoComplete="new-password"
          />

          <div className="space-y-2">
            <label
              htmlFor="role"
              className="block text-sm font-medium text-slate-700"
            >
              Role
            </label>
            <select
              id="role"
              name="role"
              value={role}
              onChange={(event) => setRole(event.target.value as UserRole)}
              required
              className={selectClassName}
            >
              {roles
                .filter((item) => isAdmin || ["manager", "employee"].includes(item.value))
                .map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
                ))}
            </select>
            <p className="text-xs leading-5 text-slate-500">
              Roles determine access to company information and appraisal
              features. Only authorized users may assign privileged roles.
            </p>
          </div>

          {role !== "admin" && <div className="space-y-2">
            <label
              htmlFor="team_id"
              className="block text-sm font-medium text-slate-700"
            >
              Team
            </label>
            <select
              id="team_id"
              name="team_id"
              value={teamId}
              onChange={(event) => setTeamId(event.target.value)}
              required
              className={selectClassName}
            >
              <option value="">Select a team</option>
              {teams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.team_name}
                </option>
              ))}
            </select>
          </div>}

          {role === "employee" && (
            <div className="space-y-2">
              <label
                htmlFor="manager_id"
                className="block text-sm font-medium text-slate-700"
              >
                Reporting Manager
              </label>
              <select
                id="manager_id"
                name="manager_id"
                value={managerId}
                onChange={(event) => setManagerId(event.target.value)}
                required
                className={selectClassName}
              >
                <option value="">Select a manager</option>
                {managers.map((manager) => (
                  manager.team_id === teamId && (
                    <option key={manager.id} value={manager.id}>
                      {manager.full_name}
                    </option>
                  )
                ))}
              </select>
              {teamId &&
                !managers.some((manager) => manager.team_id === teamId) && (
                  <p className="text-xs text-amber-700">
                    No active manager is configured for this team. Add a manager
                    before creating an employee account.
                  </p>
                )}
            </div>
          )}
        </div>

        {error && (
          <p
            role="alert"
            className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm leading-5 text-red-700"
          >
            {error}
          </p>
        )}

        {message && (
          <p
            role="status"
            className="mt-5 rounded-xl border border-green-200 bg-green-50 p-3 text-sm leading-5 text-green-800"
          >
            {message}
          </p>
        )}

        <div className="mt-7">
          <ActionButton
            type="submit"
            disabled={loading}
            fullWidthOnMobile
            className="w-full sm:w-auto"
          >
            {loading ? "Submitting..." : "Add Company User"}
          </ActionButton>
        </div>
      </div>
    </form>
  );
}
