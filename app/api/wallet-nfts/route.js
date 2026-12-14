import { NextResponse } from "next/server";
import { fetchWalletNfts } from "@/lib/alchemy";
import { alchemyLimiter, authenticateRequest } from "@/lib/server-auth";

export const dynamic = "force-dynamic";

export async function GET(req) {
  const auth = await authenticateRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const rate = alchemyLimiter.check(`nft:${auth.userId}`);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many NFT requests" },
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
    const result = await fetchWalletNfts(walletAddress);
    return NextResponse.json(
      {
        totalCount: result.totalCount,
        nfts: result.nfts,
        isShapeCraftKeyHolder: result.isShapeCraftKeyHolder,
      },
      {
        status: 200,
        headers: { "Cache-Control": "private, max-age=60" },
      },
    );
  } catch {
    console.error("Failed to fetch wallet NFTs");
    return NextResponse.json(
      { error: "Failed to fetch NFTs" },
      {
        status: 502,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }
}
