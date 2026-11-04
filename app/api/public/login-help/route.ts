import { createHmac } from "node:crypto";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase-admin";

export const runtime = "nodejs";

type RequestBody = {
  question?: unknown;
};

export async function POST(request: Request) {
  let body: RequestBody;

  try {
    body = (await request.json()) as RequestBody;
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  if (
    typeof body.question !== "string" ||
    body.question.trim().length < 3 ||
    body.question.trim().length > 1000
  ) {
    return NextResponse.json(
      { error: "Enter a question between 3 and 1,000 characters." },
      { status: 400 },
    );
  }

  const question = body.question.trim();

  if (/(password|passcode|one.time.code|otp|api.key)\s*[:=]/i.test(question)) {
    return NextResponse.json(
      { error: "Please don’t enter passwords, codes, or secret keys." },
      { status: 400 },
    );
  }

  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const apiKey = process.env.GEMINI_API_KEY;

  if (!serviceRoleKey || !apiKey) {
    return NextResponse.json(
      { error: "Public login help is temporarily unavailable." },
      { status: 503 },
    );
  }

  const forwardedFor = request.headers.get("x-forwarded-for");
  const ipAddress =
    forwardedFor?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown";

  const ipHash = createHmac("sha256", serviceRoleKey)
    .update(ipAddress)
    .digest("hex");

  const admin = createAdminClient();
  const { data: allowed, error: limitError } = await admin.rpc(
    "consume_public_helpdesk_request",
    {
      p_ip_hash: ipHash,
      p_limit: 10,
    },
  );

  if (limitError) {
    console.error("Public login help rate-limit error:", limitError);
    return NextResponse.json(
      { error: "Public login help is temporarily unavailable." },
      { status: 503 },
    );
  }

  if (!allowed) {
    return NextResponse.json(
      { error: "Too many questions. Please try again later." },
      { status: 429 },
    );
  }

  const model = process.env.GEMINI_MODEL || "gemini-3.1-flash-lite";

  try {
    const geminiResponse = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [
              {
                text: [
                  "You are Blanco Appraisals' public sign-in help assistant.",
                  "Answer only general login and employee registration questions using these approved facts:",
                  "Public registration is for employee accounts.",
                  "HR and admin accounts are created by an authorized admin.",
                  "Manager accounts are created by an authorized admin or HR user.",
                  "Employees select their team and reporting manager during registration.",
                  "If no active manager is available for a team, the user should contact HR.",
                  "After registration, the user signs in with their company email and password.",
                  "Inactive accounts should contact HR.",
                  "The application currently has no self-service password reset flow.",
                  "Never request or repeat passwords, verification codes, or secret keys.",
                  "Never claim to access, unlock, or change an account.",
                  "If the approved facts do not answer the question, say to contact the company's HR team or administrator.",
                ].join(" "),
              },
            ],
          },
          contents: [
            {
              role: "user",
              parts: [{ text: question }],
            },
          ],
          generationConfig: {
            maxOutputTokens: 400,
            temperature: 0.2,
          },
        }),
      },
    );

    if (!geminiResponse.ok) {
      console.error(
        "Public login help Gemini error:",
        geminiResponse.status,
      );
      return NextResponse.json(
        { error: "Unable to get an answer right now. Please try again later." },
        { status: 502 },
      );
    }

    const result = await geminiResponse.json();
    const answer = result.candidates?.[0]?.content?.parts
      ?.map((part: { text?: string }) => part.text ?? "")
      .join("")
      .trim();

    if (!answer) {
      return NextResponse.json(
        { error: "Unable to get an answer right now. Please try again later." },
        { status: 502 },
      );
    }

    const inputTokens = Number(result.usageMetadata?.promptTokenCount ?? 0);
    const outputTokens = Number(
      result.usageMetadata?.candidatesTokenCount ?? 0,
    );

    const { error: usageError } = await admin
      .from("helpdesk_ai_usage")
      .insert({
        ticket_id: null,
        model: result.modelVersion || model,
        input_tokens: Number.isFinite(inputTokens) ? inputTokens : 0,
        output_tokens: Number.isFinite(outputTokens) ? outputTokens : 0,
        cost_usd: 0,
      });

    if (usageError) {
      console.error("Public login help usage logging failed:", usageError);
    }

    return NextResponse.json({ answer });
  } catch (error) {
    console.error("Public login help request failed:", error);
    return NextResponse.json(
      { error: "Unable to get an answer right now. Please try again later." },
      { status: 502 },
    );
  }
}