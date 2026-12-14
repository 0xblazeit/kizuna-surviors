import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { gameStats } from "@/db/schema";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [result] = await db
      .select({
        count: sql`cast(count(*) as integer)`,
      })
      .from(gameStats);

    return NextResponse.json(
      { count: result?.count ?? 0 },
      {
        status: 200,
        headers: {
          "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
        },
      },
    );
  } catch {
    console.error("Failed to fetch total game plays");
    return NextResponse.json({ error: "Failed to fetch total game plays" }, { status: 500 });
  }
}
