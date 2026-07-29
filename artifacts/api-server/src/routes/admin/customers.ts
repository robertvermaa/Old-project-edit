import { Router, type IRouter } from "express";
import { ilike, or, sql } from "drizzle-orm";
import { db, customersTable } from "@workspace/db";

const router: IRouter = Router();

router.get("/admin/customers", async (req, res): Promise<void> => {
  const limit = Math.min(parseInt(String(req.query.limit ?? "100"), 10) || 100, 500);
  const offset = parseInt(String(req.query.offset ?? "0"), 10) || 0;
  const search = req.query.search as string | undefined;

  const customers = await db
    .select()
    .from(customersTable)
    .where(
      search
        ? or(ilike(customersTable.email, `%${search}%`), ilike(customersTable.name ?? "", `%${search}%`))
        : undefined,
    )
    .orderBy(sql`${customersTable.lastOrderAt} desc nulls last`)
    .limit(limit)
    .offset(offset);

  res.json(
    customers.map((c) => ({
      id: c.id,
      userId: c.userId,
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
