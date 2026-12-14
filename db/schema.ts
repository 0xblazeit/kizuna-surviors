import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

const currentUtcTimestamp = sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`;

export const gameStats = sqliteTable(
  "gameStats",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    username: text("username"),
    walletAddress: text("wallet_address").notNull(),
    profileImage: text("profile_image"),
    gold: integer("gold").notNull(),
    kills: integer("kills").notNull(),
    waveNumber: integer("wave_number").notNull(),
    timeAlive: text("time_alive").notNull(),
    timeAliveMS: integer("time_alive_ms").notNull(),
    createdAt: text("created_at")
      .notNull()
      .$defaultFn(() => new Date().toISOString()),
  },
  (table) => ({
    goldIdx: index("idx_game_stats_gold").on(table.gold),
    walletIdx: index("idx_game_stats_wallet").on(table.walletAddress),
  }),
);

export const accountTable = sqliteTable(
  "account",
  {
    userName: text("username").primaryKey().notNull(),
    walletAddress: text("wallet_address").notNull(),
    profileImage: text("profile_image").notNull(),
    createdAt: text("created_at").default(currentUtcTimestamp).notNull(),
    updatedAt: text("updated_at").$onUpdate(() => new Date().toISOString()),
  },
  (table) => ({
    walletIdx: index("idx_account_wallet").on(table.walletAddress),
  }),
);
