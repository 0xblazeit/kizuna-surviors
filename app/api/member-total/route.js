import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { accountTable } from "@/db/schema";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [result] = await db
      .select({
        count: sql`cast(count(*) as integer)`,
      })
      .from(accountTable);

    return NextResponse.json(
      { count: result?.count ?? 0 },
      {
        status: 200,
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120",
        },
      },
    );
  } catch {
    console.error("Failed to fetch member count");
    return NextResponse.json({ error: "Failed to fetch member count" }, { status: 500 });
  }
}
