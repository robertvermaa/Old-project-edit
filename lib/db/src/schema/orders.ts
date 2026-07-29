import { pgTable, serial, integer, text, timestamp } from "drizzle-orm/pg-core";
import { jobsTable } from "./jobs";
import { storesTable } from "./stores";

export const ordersTable = pgTable("orders", {
  id: serial("id").primaryKey(),
  jobId: integer("job_id")
    .notNull()
    .references(() => jobsTable.id),
  storeId: integer("store_id").references(() => storesTable.id),
  rowNumber: integer("row_number").notNull(),
  status: text("status").notNull().default("pending"),
  platformOrderId: text("platform_order_id"),
  errorMessage: text("error_message"),
  customerName: text("customer_name"),
  email: text("email"),
  address: text("address"),
  productName: text("product_name"),
  receiptSent: integer("receipt_sent").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Order = typeof ordersTable.$inferSelect;
export type NewOrder = typeof ordersTable.$inferInsert;
