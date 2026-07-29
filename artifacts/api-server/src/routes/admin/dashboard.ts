import { Router, type IRouter } from "express";
import { sql } from "drizzle-orm";
import { db, usersTable, storesTable, jobsTable, ordersTable } from "@workspace/db";

const router: IRouter = Router();

router.get("/admin/dashboard", async (_req, res): Promise<void> => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [[users], [stores], [activeJobs], [ordersToday], storeHealth] = await Promise.all([
    db.select({ count: sql<number>`count(*)` }).from(usersTable).where(sql`deleted_at is null`),
    db.select({ count: sql<number>`count(*)` }).from(storesTable),
    db.select({ count: sql<number>`count(*)` }).from(jobsTable).where(sql`status = 'running'`),
    db.select({
      total: sql<number>`count(*)`,
      success: sql<number>`count(*) filter (where status = 'success')`,
      failed: sql<number>`count(*) filter (where status = 'failed')`,
    }).from(ordersTable).where(sql`created_at >= ${today.toISOString()}`),
    db.select({
      status: storesTable.status,
      count: sql<number>`count(*)`,
    }).from(storesTable).groupBy(storesTable.status),
  ]);

  res.json({
    totalUsers: Number(users.count),
    totalStores: Number(stores.count),
    activeJobs: Number(activeJobs.count),
    ordersToday: Number(ordersToday.total),
    successOrdersToday: Number(ordersToday.success),
    failedOrdersToday: Number(ordersToday.failed),
    storeHealth: storeHealth.map((s) => ({ status: s.status, count: Number(s.count) })),
  });
});

export default router;
