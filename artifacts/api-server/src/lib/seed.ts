import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db, usersTable, subscriptionsTable } from "@workspace/db";
import { logger } from "./logger";

export async function seedAdminUser(): Promise<void> {
  try {
    const existing = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.email, "admin@admin.com"));

    if (existing.length > 0) {
      const sub = await db
        .select()
        .from(subscriptionsTable)
        .where(eq(subscriptionsTable.userId, existing[0].id));
      if (sub.length === 0) {
        await db.insert(subscriptionsTable).values({
          userId: existing[0].id,
          planName: "Basic",
          dailyOrderLimit: 500,
          concurrentJobs: 1,
          orderConcurrency: 3,
          orderDelayMs: 1000,
        });
      }
      return;
    }

    const passwordHash = await bcrypt.hash("admin123", 10);
    const [user] = await db
      .insert(usersTable)
      .values({
        email: "admin@admin.com",
        name: "Admin",
        passwordHash,
        role: "admin",
        status: "active",
      })
      .returning();

    await db.insert(subscriptionsTable).values({
      userId: user.id,
      planName: "Basic",
      dailyOrderLimit: 500,
      concurrentJobs: 1,
      orderConcurrency: 3,
      orderDelayMs: 1000,
    });

    logger.info("Admin user seeded: admin@admin.com / admin123");
  } catch (err) {
    logger.error({ err }, "Failed to seed admin user");
  }
}
