import { pgTable, integer, primaryKey } from "drizzle-orm/pg-core";
import { usersTable } from "./users";
import { storesTable } from "./stores";

export const userStoreAssignmentsTable = pgTable(
  "user_store_assignments",
  {
    userId: integer("user_id")
      .notNull()
      .references(() => usersTable.id),
    storeId: integer("store_id")
      .notNull()
      .references(() => storesTable.id),
  },
  (table) => [primaryKey({ columns: [table.userId, table.storeId] })],
);

export type UserStoreAssignment = typeof userStoreAssignmentsTable.$inferSelect;
