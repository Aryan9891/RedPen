import { NextRequest, NextResponse } from "next/server";
import { callGeminiAnalyze } from "@/lib/geminiAnalyze";
import { checkRateLimit } from "@/lib/rateLimit";
import { AnalyzeRequestSchema } from "@/lib/schema";

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  return req.headers.get("x-real-ip") ?? "unknown";
}

export async function POST(req: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "Server is missing GEMINI_API_KEY configuration." },
      { status: 500 }
    );
  }

  const ip = getClientIp(req);
  const rate = checkRateLimit(ip);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: `Rate limit reached. Please wait ${rate.retryAfterSec}s before analyzing another notice.`,
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(rate.retryAfterSec ?? 60),
        },
      }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsedReq = AnalyzeRequestSchema.safeParse(body);
  if (!parsedReq.success) {
    const firstIssue = parsedReq.error.issues[0]?.message ?? "Invalid input.";
    const status = firstIssue.includes("exceeds") ? 413 : 400;
    return NextResponse.json({ error: firstIssue }, { status });
  }

  try {
    const result = await callGeminiAnalyze(parsedReq.data.text, apiKey);
    return NextResponse.json(result);
  } catch (err) {
    console.error("Gemini analyze error:", err);
    return NextResponse.json(
      { error: "Failed to analyze notice with Gemini. Please try again." },
      { status: 502 }
    );
  }
}
