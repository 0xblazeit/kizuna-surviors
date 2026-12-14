import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const PRICE_CACHE_TTL_MS = 60_000;
const FETCH_TIMEOUT_MS = 5_000;

let cachedPrice = null;

export async function GET() {
  const now = Date.now();
  if (cachedPrice && cachedPrice.expiresAt > now) {
    return NextResponse.json(cachedPrice.value, {
      status: 200,
      headers: {
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
      },
    });
  }

  try {
    const response = await fetch("https://min-api.cryptocompare.com/data/pricemultifull?fsyms=ETH&tsyms=USD", {
      cache: "no-store",
      headers: {
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    if (!response.ok) {
      return NextResponse.json({ error: "Failed to fetch price" }, { status: 502 });
    }

    const data = await response.json();
    const usd = data?.RAW?.ETH?.USD;
    const price = Number(usd?.PRICE);
    const changePercent24h = Number(usd?.CHANGEPCT24HOUR);
    const changePercent1h = Number(usd?.CHANGEPCTHOUR);

    if (!Number.isFinite(price) || price <= 0) {
      return NextResponse.json({ error: "Invalid price payload" }, { status: 502 });
    }

    const value = {
      price,
      changePercent24h: Number.isFinite(changePercent24h) ? changePercent24h : 0,
      changePercent1h: Number.isFinite(changePercent1h) ? changePercent1h : 0,
    };

    cachedPrice = {
      value,
      expiresAt: now + PRICE_CACHE_TTL_MS,
    };

    return NextResponse.json(value, {
      status: 200,
      headers: {
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
      },
    });
  } catch {
    console.error("Error fetching ETH price");
    return NextResponse.json({ error: "Failed to fetch price" }, { status: 502 });
  }
}
