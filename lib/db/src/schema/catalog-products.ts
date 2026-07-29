import { pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

export const catalogProductsTable = pgTable("catalog_products", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  price: text("price").notNull(),
  compareAtPrice: text("compare_at_price"),
  imageUrl: text("image_url"),
  sku: text("sku"),
  tags: text("tags"), // JSON string array
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type CatalogProduct = typeof catalogProductsTable.$inferSelect;
export type NewCatalogProduct = typeof catalogProductsTable.$inferInsert;
