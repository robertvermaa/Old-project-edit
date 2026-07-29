import { Router, type IRouter } from "express";
import { sql } from "drizzle-orm";
import { db, ordersTable, storesTable } from "@workspace/db";

const router: IRouter = Router();

router.get("/admin/analytics", async (req, res): Promise<void> => {
  const days = Math.min(parseInt(String(req.query.days ?? "30"), 10) || 30, 90);
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  const [dailyOrders, storeUtil, successTrend] = await Promise.all([
    db
      .select({
        date: sql<string>`date_trunc('day', created_at)::date::text`,
        count: sql<number>`count(*)`,
        failedCount: sql<number>`count(*) filter (where status = 'failed')`,
      })
      .from(ordersTable)
      .where(sql`created_at >= ${since.toISOString()}`)
      .groupBy(sql`date_trunc('day', created_at)`)
      .orderBy(sql`date_trunc('day', created_at)`),
    db
      .select({
        storeId: storesTable.id,
        storeName: storesTable.name,
        ordersCount: sql<number>`count(${ordersTable.id})`,
      })
      .from(storesTable)
      .leftJoin(ordersTable, sql`${ordersTable.storeId} = ${storesTable.id} and ${ordersTable.createdAt} >= ${since.toISOString()}`)
      .groupBy(storesTable.id, storesTable.name)
      .orderBy(sql`count(${ordersTable.id}) desc`)
      .limit(20),
    db
      .select({
        date: sql<string>`date_trunc('day', created_at)::date::text`,
        rate: sql<number>`round(100.0 * count(*) filter (where status = 'success') / nullif(count(*), 0), 2)`,
      })
      .from(ordersTable)
      .where(sql`created_at >= ${since.toISOString()}`)
      .groupBy(sql`date_trunc('day', created_at)`)
      .orderBy(sql`date_trunc('day', created_at)`),
  ]);

  res.json({
    ordersPerDay: dailyOrders.map((d) => ({
      date: d.date,
      count: Number(d.count),
      failedCount: Number(d.failedCount),
    })),
    storeUtilization: storeUtil.map((s) => ({
      storeId: s.storeId,
      storeName: s.storeName,
      ordersCount: Number(s.ordersCount),
    })),
    successRateTrend: successTrend.map((t) => ({
      date: t.date,
      rate: Number(t.rate) || 0,
    })),
  });
});

export default router;
