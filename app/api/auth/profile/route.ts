import { NextResponse } from "next/server";
import { getAuthenticatedProfile } from "@/lib/server-auth";

export async function GET() {
  try {
    const currentUser = await getAuthenticatedProfile();

    if (!currentUser) {
      return NextResponse.json(
        { error: "Please sign in again." },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      );
    }

    return NextResponse.json(
      {
        profile: {
          role: currentUser.profile.role,
          employment_status: currentUser.profile.employment_status,
        },
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Login profile lookup error:", error);
    return NextResponse.json(
      { error: "Unable to load your account profile." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
