import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase-server";

export async function GET(request: NextRequest) {
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const code = request.nextUrl.searchParams.get("code");
  const type = request.nextUrl.searchParams.get("type");

  if ((!tokenHash || type !== "invite") && !code) {
    return NextResponse.redirect(new URL("/login?invite=invalid", request.url));
  }

  const supabase = await createClient();
  let confirmationError: Error | null = null;

  if (tokenHash && type === "invite") {
    const { error } = await supabase.auth.verifyOtp({
        token_hash: tokenHash,
        type: "invite",
      })
    confirmationError = error;
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    confirmationError = error;
  }

  if (confirmationError) {
    console.error("Account invitation confirmation error:", confirmationError);
    return NextResponse.redirect(new URL("/login?invite=expired", request.url));
  }

  return NextResponse.redirect(new URL("/set-password", request.url));
}
