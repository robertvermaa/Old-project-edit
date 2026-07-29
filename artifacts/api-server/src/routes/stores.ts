import { Router, type IRouter } from "express";
import { eq, inArray } from "drizzle-orm";
import { db, storesTable, userStoreAssignmentsTable } from "@workspace/db";
import { requireAuth } from "../middlewares/auth";

const router: IRouter = Router();

router.get("/stores", requireAuth, async (req, res): Promise<void> => {
  const assignments = await db
    .select({ storeId: userStoreAssignmentsTable.storeId })
    .from(userStoreAssignmentsTable)
    .where(eq(userStoreAssignmentsTable.userId, req.user!.id));

  if (assignments.length === 0) {
    res.json([]);
    return;
  }

  const storeIds = assignments.map((a) => a.storeId);
  const stores = await db
    .select()
    .from(storesTable)
    .where(inArray(storesTable.id, storeIds));

  res.json(
    stores.map((s) => ({
      id: s.id,
      name: s.name,
      url: s.url,
      status: s.status,
      successRate: s.successRate ?? null,
      rateLimitStatus: s.rateLimitStatus ?? null,
      disabledReason: s.disabledReason ?? null,
      createdAt: s.createdAt.toISOString(),
    })),
  );
});

export default router;
