import { desc, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { gameStats } from "@/db/schema";
import { hashPlayerKey } from "@/lib/server-auth";
import { maskWalletAddress, sanitizeAvatarUrl, sanitizeUsername } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [results, [countResult]] = await Promise.all([
      db
        .select({
          id: gameStats.id,
          username: gameStats.username,
          walletAddress: gameStats.walletAddress,
          profileImage: gameStats.profileImage,
          gold: gameStats.gold,
          kills: gameStats.kills,
          waveNumber: gameStats.waveNumber,
          timeAlive: gameStats.timeAlive,
          timeAliveMS: gameStats.timeAliveMS,
        })
        .from(gameStats)
        .orderBy(desc(gameStats.gold))
        .limit(5),
      db
        .select({
          count: sql`cast(count(*) as integer)`,
        })
        .from(gameStats),
    ]);

    const publicData = results.map((row) => ({
      id: row.id,
      username: sanitizeUsername(row.username),
      walletDisplay: maskWalletAddress(row.walletAddress),
      playerHash: hashPlayerKey(row.walletAddress || row.username || String(row.id)),
      profileImage: sanitizeAvatarUrl(row.profileImage),
      gold: row.gold,
      kills: row.kills,
      waveNumber: row.waveNumber,
      timeAlive: row.timeAlive,
      timeAliveMS: row.timeAliveMS,
    }));

    return NextResponse.json(
      {
        totalGames: countResult?.count ?? 0,
        data: publicData,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "public, s-maxage=15, stale-while-revalidate=30",
        },
      },
    );
  } catch {
    console.error("Failed to retrieve game results");
    return NextResponse.json({ error: "Failed to retrieve game results" }, { status: 500 });
  }
}
