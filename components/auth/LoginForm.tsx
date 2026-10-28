
"use client";

import { useRef, useState } from "react";
import { createClient } from "@/lib/supabase";
import { motion, AnimatePresence } from "framer-motion";

const inputClass =
  "mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10";

type FieldProps = {
  label: string;
  children: React.ReactNode;
};

function Field({ label, children }: FieldProps) {
  return (
    <label className="block text-sm font-medium text-slate-700">
      {label}
      {children}
    </label>
  );
}

export default function LoginForm() {
  const supabase = createClient();
  const touchStart = useRef<number | null>(null);

  const [mode, setMode] = useState<"login" | "register">("login");
  const [fullName, setFullName] = useState("");
  const [employeeCode, setEmployeeCode] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [teamId, setTeamId] = useState("");
  const [teams, setTeams] = useState<{ id: string; team_name: string }[]>([]);
  const [managers, setManagers] = useState<
    { id: string; full_name: string; team_id: string }[]
  >([]);
  const [managerId, setManagerId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  function changeMode(nextMode: "login" | "register") {
    setError("");
    setMessage("");
    setMode(nextMode);

    if (nextMode === "register" && teams.length === 0) {
      void fetch("/api/teams")
        .then(async (response) => {
          const result = await response.json();

          if (!response.ok) {
            throw new Error(result.error || "Unable to load teams.");
          }

          setTeams(result.teams);
          setManagers(result.managers);
        })
        .catch((loadError: unknown) => {
          console.error("Team list load error:", loadError);
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Unable to load teams. Please try again."
          );
        });
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);

    try {
      if (mode === "register") {
        if (password.length < 8 || password.length > 128) {
          setError("Choose a password between 8 and 128 characters.");
          return;
        }

        if (password !== confirmPassword) {
          setError("The passwords do not match.");
          return;
        }

        const response = await fetch("/api/register", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            fullName,
            employeeCode,
            email,
            password,
            role: "employee",
            teamId,
            managerId,
          }),
        });

        const result = await response.json();

        if (!response.ok) {
          setError(result.error || "Registration could not be completed.");
          return;
        }

        setMessage(result.message || "Account created. You can now sign in.");
        setPassword("");
        setConfirmPassword("");
        return;
      }

      // Step 1: Sign in with Supabase Auth.
      const { data: loginData, error: loginError } =
        await supabase.auth.signInWithPassword({
          email: email.trim().toLowerCase(),
          password,
        });

      if (loginError) {
        console.error("Admin login error:", loginError);
        setError(loginError.message);
        return;
      }

      // Step 2: Verify the signed-in user.
      const user = loginData.user;

      if (!user) {
        console.error("Login succeeded but no user was returned.");
        setError("Unable to verify your account. Please try again.");
        return;
      }

      // Step 3: Load the user's role and employment status from the server.
      const profileResponse = await fetch("/api/auth/profile", {
        cache: "no-store",
      });
      const profileResult = await profileResponse.json();

      if (!profileResponse.ok) {
        await supabase.auth.signOut();
        setError(
          profileResult.error || "Unable to load your account profile."
        );
        return;
      }

      const profile = profileResult.profile as {
        role: string;
        employment_status: string;
      } | null;

      if (!profile) {
        console.error("No profile found for authenticated user:", user.id);
        await supabase.auth.signOut();
        setError("No employee profile was found for this account.");
        return;
      }

      if (profile.employment_status !== "active") {
        await supabase.auth.signOut();
        setError("Your account is not active. Please contact HR.");
        return;
      }

      // Step 4: Redirect according to the role stored in the database.
      const destinations: Record<string, string> = {
        admin: "/admin",
        hr: "/hr",
        manager: "/manager",
        employee: "/employee",
      };

      const destination = destinations[profile.role];

      if (!destination) {
        console.error("Unrecognized profile role:", profile.role);
        await supabase.auth.signOut();
        setError(`Unrecognized account role: ${profile.role}`);
        return;
      }

      window.location.assign(destination);
    } catch (error) {
      console.error("Login or registration error:", error);
      setError(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main
      className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#071426] px-4 py-8 text-slate-900"
      onTouchStart={(e) => {
        touchStart.current = e.touches[0]?.clientY ?? null;
      }}
      onTouchEnd={(e) => {
        if (touchStart.current === null) return;

        const distance =
          e.changedTouches[0].clientY - touchStart.current;

        if (distance < -90) changeMode("register");
        if (distance > 90) changeMode("login");

        touchStart.current = null;
      }}
    >
      <div className="pointer-events-none absolute inset-0 animate-[blueprint_18s_linear_infinite] opacity-30 [background-image:linear-gradient(rgba(100,180,255,.12)_1px,transparent_1px),linear-gradient(90deg,rgba(100,180,255,.12)_1px,transparent_1px)] [background-size:42px_42px]" />

      <div className="pointer-events-none absolute -left-24 top-20 h-72 w-72 animate-pulse rounded-full bg-blue-500/20 blur-[100px]" />
      <div className="pointer-events-none absolute -right-20 bottom-10 h-72 w-72 animate-pulse rounded-full bg-cyan-400/15 blur-[100px]" />

      <section className="relative w-full max-w-md overflow-hidden rounded-[28px] border border-white/15 bg-white shadow-2xl shadow-black/30">
        <div className="relative overflow-hidden bg-gradient-to-br from-[#10294b] via-[#173d68] to-[#0a1830] px-7 pb-7 pt-8 text-white">
          <div className="absolute -right-12 -top-16 h-48 w-48 rounded-full border border-white/10" />
          <div className="absolute -right-6 -top-10 h-36 w-36 rounded-full border border-white/10" />

          <div className="relative flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/20 bg-white/10 text-xl font-black">
              B
            </div>

            <div>
              <p className="text-sm font-bold tracking-[0.2em]">BLANCO</p>
              <p className="mt-1 text-[10px] tracking-[0.22em] text-blue-200">
                PEOPLE &amp; PERFORMANCE
              </p>
            </div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={mode}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25 }}
              className="relative mt-8"
            >
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-cyan-300">
                Employee Appraisal Portal
              </p>

              <h1 className="mt-3 text-3xl font-semibold tracking-tight">
                {mode === "login"
                  ? "Welcome back."
                  : "Your journey starts here."}
              </h1>

              <p className="mt-2 max-w-xs text-sm leading-6 text-blue-100/80">
                {mode === "login"
                  ? "Sign in to see your goals, feedback and progress."
                  : "Create an account to get started with Blanco."}
              </p>
            </motion.div>
          </AnimatePresence>

          <div className="relative mt-7 flex gap-2">
            <button
              type="button"
              onClick={() => changeMode("login")}
              className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                mode === "login"
                  ? "bg-white text-[#10294b]"
                  : "border border-white/25 text-white hover:bg-white/10"
              }`}
            >
              Sign in
            </button>

            <button
              type="button"
              onClick={() => changeMode("register")}
              className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                mode === "register"
                  ? "bg-white text-[#10294b]"
                  : "border border-white/25 text-white hover:bg-white/10"
              }`}
            >
              Create account
            </button>
          </div>
        </div>

        <div className="px-7 py-7">
          <div className="mb-6 flex items-center justify-center gap-2 text-xs text-slate-400">
            <span
              className={`h-1 w-8 rounded-full ${
                mode === "login" ? "bg-blue-600" : "bg-slate-200"
              }`}
            />
            <span
              className={`h-1 w-8 rounded-full ${
                mode === "register" ? "bg-blue-600" : "bg-slate-200"
              }`}
            />
            <span>
              {mode === "login" ? "Secure access" : "Account registration"}
            </span>
          </div>

          <AnimatePresence mode="wait">
            <motion.form
              key={mode}
              onSubmit={handleSubmit}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.25 }}
              className="space-y-4"
            >
              {mode === "register" && (
                <>
                  <Field label="Full name">
                    <input
                      required
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Enter your full name"
                      className={inputClass}
                      maxLength={150}
                    />
                  </Field>

                  <Field label="Employee ID">
                    <input
                      required
                      autoComplete="off"
                      value={employeeCode}
                      onChange={(e) => setEmployeeCode(e.target.value)}
                      placeholder="e.g. BL-0102"
                      className={inputClass}
                      maxLength={50}
                    />
                  </Field>

                  <div className="rounded-xl border border-blue-100 bg-blue-50 p-3">
                    <p className="text-sm font-semibold text-blue-800">
                      Employee account
                    </p>
                    <p className="mt-1 text-xs leading-5 text-blue-700">
                      Managers, HR, and Admin accounts are created by an
                      authorized Admin or HR user.
                    </p>
                  </div>

                  <Field label="Team">
                    <select
                      required
                      value={teamId}
                      onChange={(e) => {
                        setTeamId(e.target.value);
                        setManagerId("");
                      }}
                      className={inputClass}
                    >
                      <option value="">Select your team</option>
                      {teams.map((team) => (
                        <option key={team.id} value={team.id}>
                          {team.team_name}
                        </option>
                      ))}
                    </select>
                  </Field>

                  <Field label="Reporting manager">
                    <select
                      required
                      value={managerId}
                      onChange={(e) => setManagerId(e.target.value)}
                      className={inputClass}
                    >
                      <option value="">Select your manager</option>
                      {managers
                        .filter((manager) => manager.team_id === teamId)
                        .map((manager) => (
                          <option key={manager.id} value={manager.id}>
                            {manager.full_name}
                          </option>
                        ))}
                    </select>
                    {teamId &&
                      !managers.some(
                        (manager) => manager.team_id === teamId
                      ) && (
                        <span className="mt-2 block text-xs text-amber-700">
                          No active manager is configured for this team.
                          Contact HR to create your account.
                        </span>
                      )}
                  </Field>
                </>
              )}

              <Field label="Company email">
                <input
                  required
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className={inputClass}
                  maxLength={254}
                />
              </Field>

              <Field label={mode === "login" ? "Password" : "Create password"}>
                <input
                  required
                  type="password"
                  autoComplete={
                    mode === "login" ? "current-password" : "new-password"
                  }
                  minLength={8}
                  maxLength={128}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    mode === "login"
                      ? "Enter your password"
                      : "At least 8 characters"
                  }
                  className={inputClass}
                />
              </Field>

              {mode === "register" && (
                <Field label="Confirm password">
                  <input
                    required
                    type="password"
                    autoComplete="new-password"
                    minLength={8}
                    maxLength={128}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your password"
                    className={inputClass}
                  />
                </Field>
              )}

              {error && (
                <p
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
                >
                  {error}
                </p>
              )}

              {message && (
                <p
                  role="status"
                  className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800"
                >
                  {message}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="group flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-700 to-blue-600 px-4 py-3.5 text-sm font-semibold text-white shadow-lg shadow-blue-700/20 transition duration-300 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-blue-700/25 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading
                  ? "Please wait..."
                  : mode === "login"
                    ? "Sign in securely"
                    : "Create account"}
                {!loading && (
                  <span className="transition-transform group-hover:translate-x-1">
                    →
                  </span>
                )}
              </button>

              <p className="text-center text-xs leading-5 text-slate-500">
                {mode === "login" ? (
                  <>
                    First time here?{" "}
                    <button
                      type="button"
                      onClick={() => changeMode("register")}
                      className="font-semibold text-blue-700 hover:underline"
                    >
                      Register here
                    </button>
                  </>
                ) : (
                  <>
                    Already registered?{" "}
                    <button
                      type="button"
                      onClick={() => changeMode("login")}
                      className="font-semibold text-blue-700 hover:underline"
                    >
                      Sign in
                    </button>
                  </>
                )}
              </p>
            </motion.form>
          </AnimatePresence>
        </div>

        <div className="border-t border-slate-100 bg-slate-50 px-6 py-4 text-center">
          <p className="text-[10px] font-medium tracking-[0.15em] text-slate-400">
            PEOPLE · PRECISION · PROGRESS
          </p>
          <p className="mt-2 text-[11px] text-slate-400">
            On mobile, swipe up for registration or down to return.
          </p>
        </div>
      </section>

      <style jsx global>{`
        @keyframes blueprint {
          from {
            background-position: 0 0;
          }
          to {
            background-position: 42px 42px;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          *,
          *::before,
          *::after {
            animation-duration: 0.01ms !important;
            transition-duration: 0.01ms !important;
          }
        }
      `}</style>
    </main>
  );
}