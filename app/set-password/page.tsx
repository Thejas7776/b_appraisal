import { redirect } from "next/navigation";
import { getAuthenticatedProfile } from "@/lib/server-auth";
import SetPasswordForm from "@/components/auth/SetPasswordForm";

export default async function SetPasswordPage() {
  const currentUser = await getAuthenticatedProfile();

  if (!currentUser) {
    redirect("/login");
  }

  if (currentUser.profile.employment_status !== "active") {
    redirect("/login");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <SetPasswordForm role={currentUser.profile.role} />
    </main>
  );
}
