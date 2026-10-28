"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase";
import ActionButton from "@/components/ui/ActionButton";

const destinations: Record<string, string> = {
  admin: "/admin",
  hr: "/hr",
  manager: "/manager",
  employee: "/employee",
};

export default function SetPasswordForm({ role }: { role: string }) {
  const supabase = createClient();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (password.length < 8) {
      setError("Choose a password with at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("The passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const { error: updateError } = await supabase.auth.updateUser({
        password,
      });

      if (updateError) {
        throw updateError;
      }

      const destination = destinations[role];

      if (!destination) {
        throw new Error("Your account has an unsupported role.");
      }

      window.location.assign(destination);
    } catch (submitError) {
      console.error("Initial password setup error:", submitError);
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Unable to set your password. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="w-full max-w-md space-y-5 rounded-2xl bg-white p-6 shadow-lg sm:p-8"
    >
      <div>
        <h1 className="text-2xl font-bold text-slate-950">
          Set your password
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Choose a password to finish setting up your account.
        </p>
      </div>

      <label className="block text-sm font-medium text-slate-700">
        New password
        <input
          type="password"
          autoComplete="new-password"
          minLength={8}
          maxLength={128}
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
        />
      </label>

      <label className="block text-sm font-medium text-slate-700">
        Confirm password
        <input
          type="password"
          autoComplete="new-password"
          minLength={8}
          maxLength={128}
          required
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
        />
      </label>

      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}

      <ActionButton type="submit" disabled={loading} className="w-full">
        {loading ? "Saving..." : "Set password"}
      </ActionButton>
    </form>
  );
}
