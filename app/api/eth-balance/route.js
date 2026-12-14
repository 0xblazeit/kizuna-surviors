import { NextResponse } from "next/server";
import { fetchEthBalance } from "@/lib/alchemy";
import { alchemyLimiter, authenticateRequest } from "@/lib/server-auth";

export const dynamic = "force-dynamic";

export async function GET(req) {
  const auth = await authenticateRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const rate = alchemyLimiter.check(`bal:${auth.userId}`);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many balance requests" },
      {
        status: 429,
        headers: {
          "Retry-After": String(rate.retryAfterSec),
          "Cache-Control": "no-store",
        },
      },
    );
  }

  const walletAddress = auth.identity.walletAddress;
  if (!walletAddress) {
    return NextResponse.json({ error: "No verified wallet attached to account" }, { status: 400 });
  }

  try {
    const balance = await fetchEthBalance(walletAddress);
    return NextResponse.json(
      { balance },
      {
        status: 200,
        headers: { "Cache-Control": "private, max-age=30" },
      },
    );
  } catch {
    console.error("Failed to fetch wallet ETH balance from RPC");
    return NextResponse.json(
      { error: "Unable to fetch wallet balance" },
      {
        status: 502,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }
}
