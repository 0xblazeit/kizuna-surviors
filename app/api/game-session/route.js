import { NextResponse } from "next/server";
import { authenticateRequest, createGameSessionToken, gameSessionLimiter } from "@/lib/server-auth";

export const dynamic = "force-dynamic";

export async function POST(request) {
  const auth = await authenticateRequest(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const rate = gameSessionLimiter.check(auth.userId);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many game sessions started" },
      {
        status: 429,
        headers: {
          "Retry-After": String(rate.retryAfterSec),
          "Cache-Control": "no-store",
        },
      },
    );
  }

  try {
    const session = createGameSessionToken({ userId: auth.userId });
    return NextResponse.json(session, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    console.error("Failed to create game session token");
    return NextResponse.json(
      { error: "Unable to initialize game session" },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
