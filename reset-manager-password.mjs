
import "dotenv/config";
import { createClient } from "@supabase/supabase-js";
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

const rl = createInterface({ input, output });

const managers = [
  "manager1@gmail.com",
  "manager2@gmail.com",
  "manager3@gmail.com",
  "manager4@gmail.com",
];

try {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.SUPABASE_SERVICE_ROLE_KEY
  ) {
    throw new Error("Supabase environment variables are missing.");
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  );

  for (const email of managers) {
    const password = await rl.question(
      `Enter a new temporary password for ${email}: `
    );

    if (password.length < 12) {
      console.log("Password must contain at least 12 characters. Skipped.");
      continue;
    }

    const { data: users, error: lookupError } =
      await supabase.auth.admin.listUsers();

    if (lookupError) throw lookupError;

    const manager = users.users.find(
      (user) => user.email?.toLowerCase() === email
    );

    if (!manager) {
      console.log(`Account not found: ${email}`);
      continue;
    }

    const { error } = await supabase.auth.admin.updateUserById(
      manager.id,
      { password }
    );

    if (error) {
      console.log(`Failed to reset ${email}: ${error.message}`);
      continue;
    }

    console.log(`Password reset successfully for ${email}.`);
  }
} catch (error) {
  console.error(
    "Reset failed:",
    error instanceof Error ? error.message : "Unknown error"
  );
} finally {
  rl.close();
}
