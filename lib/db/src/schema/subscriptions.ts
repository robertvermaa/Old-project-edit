import { pgTable, serial, text, integer } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const subscriptionsTable = pgTable("subscriptions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id),
  planName: text("plan_name").notNull().default("Basic"),
  dailyOrderLimit: integer("daily_order_limit").notNull().default(500),
  concurrentJobs: integer("concurrent_jobs").notNull().default(1),
  orderConcurrency: integer("order_concurrency").notNull().default(3),
  orderDelayMs: integer("order_delay_ms").notNull().default(1000),
});

export type Subscription = typeof subscriptionsTable.$inferSelect;
export type NewSubscription = typeof subscriptionsTable.$inferInsert;
