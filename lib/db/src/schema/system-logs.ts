import { pgTable, serial, integer, text, timestamp, jsonb } from "drizzle-orm/pg-core";

export const systemLogsTable = pgTable("system_logs", {
  id: serial("id").primaryKey(),
  level: text("level").notNull().default("info"),
  category: text("category").notNull(),
  message: text("message").notNull(),
  context: jsonb("context"),
  jobId: integer("job_id"),
  userId: integer("user_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type SystemLog = typeof systemLogsTable.$inferSelect;
export type NewSystemLog = typeof systemLogsTable.$inferInsert;
