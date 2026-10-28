import "server-only";

import type { User } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase-admin";
import { createClient } from "@/lib/supabase-server";

export type AppRole = "admin" | "hr" | "manager" | "employee";

export type UserProfile = {
  id: string;
  role: AppRole;
  employment_status: string;
  team_id: string | null;
};

export async function getAuthenticatedProfile(): Promise<{
  user: User;
  profile: UserProfile;
} | null> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError?.name === "AuthSessionMissingError") {
    return null;
  }

  if (authError) {
    throw new Error(`Unable to verify the current user: ${authError.message}`);
  }

  if (!user) {
    return null;
  }

  const admin = createAdminClient();
  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("id, role, employment_status, team_id")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    throw new Error(`Unable to load the current user profile: ${profileError.message}`);
  }

  if (!profile) {
    return null;
  }

  return { user, profile };
}
