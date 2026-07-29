import { pgTable, serial, text, timestamp, real } from "drizzle-orm/pg-core";

export const storesTable = pgTable("stores", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  url: text("url").notNull(),
  apiToken: text("api_token").notNull(),
  accountId: text("account_id"),
  siteId: text("site_id"),
  status: text("status").notNull().default("active"),
  successRate: real("success_rate"),
  rateLimitStatus: text("rate_limit_status"),
  disabledReason: text("disabled_reason"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Store = typeof storesTable.$inferSelect;
export type NewStore = typeof storesTable.$inferInsert;
