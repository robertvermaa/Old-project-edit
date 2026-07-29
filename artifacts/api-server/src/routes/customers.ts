import { Router, type IRouter } from "express";
import { eq, ilike, sql } from "drizzle-orm";
import { db, customersTable } from "@workspace/db";
import { requireAuth } from "../middlewares/auth";

const router: IRouter = Router();

router.get("/customers", requireAuth, async (req, res): Promise<void> => {
  const limit = Math.min(parseInt(String(req.query.limit ?? "50"), 10) || 50, 200);
  const offset = parseInt(String(req.query.offset ?? "0"), 10) || 0;
  const search = req.query.search as string | undefined;

  const customers = await db
    .select()
    .from(customersTable)
    .where(
      search
        ? sql`user_id = ${req.user!.id} and (email ilike ${"%" + search + "%"} or name ilike ${"%" + search + "%"})`
        : eq(customersTable.userId, req.user!.id),
    )
    .orderBy(sql`${customersTable.lastOrderAt} desc nulls last`)
    .limit(limit)
    .offset(offset);

  res.json(
    customers.map((c) => ({
      id: c.id,
      email: c.email,
      name: c.name ?? null,
      phone: c.phone ?? null,
      address: c.address ?? null,
      orderCount: c.orderCount,
      lastOrderAt: c.lastOrderAt?.toISOString() ?? null,
      createdAt: c.createdAt.toISOString(),
    })),
  );
});

export default router;
