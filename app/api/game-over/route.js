import { NextResponse } from "next/server";
import { db } from "@/db";
import { gameStats } from "@/db/schema";
import { authenticateRequest, gameOverLimiter, gameRunReplayGuard, verifyGameSessionToken } from "@/lib/server-auth";
import { validateGameOverPayload } from "@/lib/validation";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 8 * 1024;

export async function POST(request) {
  // Authenticate before reading or parsing the request body
  const auth = await authenticateRequest(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const rate = gameOverLimiter.check(auth.userId);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many submissions" },
      {
        status: 429,
        headers: {
          "Retry-After": String(rate.retryAfterSec),
          "Cache-Control": "no-store",
        },
      },
    );
  }

  const { walletAddress, username, profileImage } = auth.identity;
  if (!walletAddress) {
    return NextResponse.json({ error: "Verified wallet is required" }, { status: 400 });
  }

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Payload too large" }, { status: 413 });
  }

  let body;
  try {
    const rawText = await request.text();
    if (rawText.length > MAX_BODY_BYTES) {
      return NextResponse.json({ error: "Payload too large" }, { status: 413 });
    }
    body = JSON.parse(rawText);
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const session = verifyGameSessionToken(body?.sessionToken, auth.userId);
  if (!session.ok) {
    return NextResponse.json({ error: session.error }, { status: 400 });
  }

  if (!gameRunReplayGuard.consume(session.runId)) {
    return NextResponse.json({ error: "Game run already submitted" }, { status: 409 });
  }

  const validation = validateGameOverPayload(body, {
    sessionStartedAt: session.startedAt,
  });
  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  const { gold, kills, waveNumber, timeAlive, timeAliveMS } = validation.value;
  const createdAt = new Date().toISOString();

  try {
    await db.insert(gameStats).values({
      gold,
      kills,
      waveNumber,
      timeAlive,
      timeAliveMS,
      createdAt,
      username,
      walletAddress,
      profileImage,
    });

    return NextResponse.json(
      {
        message: "Game over data saved successfully",
        data: {
          gold,
          kills,
          waveNumber,
          timeAlive,
          timeAliveMS,
          createdAt,
        },
      },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    console.error("Failed to persist game over stats");
    return NextResponse.json(
      { error: "Failed to save game over data" },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
