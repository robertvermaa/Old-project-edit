import { Router, type IRouter } from "express";
import { eq, sql } from "drizzle-orm";
import { db, storesTable, userStoreAssignmentsTable } from "@workspace/db";
import { verifyStoreToken } from "../../lib/wix";

const router: IRouter = Router();

router.get("/admin/stores", async (req, res): Promise<void> => {
  const limit = Math.min(parseInt(String(req.query.limit ?? "100"), 10) || 100, 500);
  const offset = parseInt(String(req.query.offset ?? "0"), 10) || 0;

  const stores = await db
    .select({
      store: storesTable,
      assignedCount: sql<number>`count(${userStoreAssignmentsTable.userId})`,
    })
    .from(storesTable)
    .leftJoin(userStoreAssignmentsTable, eq(userStoreAssignmentsTable.storeId, storesTable.id))
    .groupBy(storesTable.id)
    .orderBy(sql`${storesTable.createdAt} desc`)
    .limit(limit)
    .offset(offset);

  res.json(
    stores.map(({ store, assignedCount }) => ({
      id: store.id,
      name: store.name,
      url: store.url,
      status: store.status,
      successRate: store.successRate ?? null,
      rateLimitStatus: store.rateLimitStatus ?? null,
      disabledReason: store.disabledReason ?? null,
      assignedUsersCount: Number(assignedCount),
      createdAt: store.createdAt.toISOString(),
    })),
  );
});

router.post("/admin/stores", async (req, res): Promise<void> => {
  const { name, url, apiToken, accountId, siteId, status } = req.body as {
    name?: string; url?: string; apiToken?: string; accountId?: string; siteId?: string; status?: string;
  };

  if (!name || !url || !apiToken) {
    res.status(400).json({ error: "name, url, and apiToken are required" });
    return;
  }

  const [store] = await db
    .insert(storesTable)
    .values({ name, url, apiToken, accountId: accountId || null, siteId: siteId || null, status: status ?? "active" })
    .returning();

  res.status(201).json(formatStore(store));
});

router.put("/admin/stores/:id", async (req, res): Promise<void> => {
  const id = parseId(req.params.id);
  if (!id) { res.status(400).json({ error: "Invalid id" }); return; }

  const { name, url, apiToken, accountId, siteId, status } = req.body as {
    name?: string; url?: string; apiToken?: string; accountId?: string; siteId?: string; status?: string;
  };

  const updates: Record<string, unknown> = {};
  if (name != null) updates.name = name;
  if (url != null) updates.url = url;
  if (apiToken != null) updates.apiToken = apiToken;
  if (accountId != null) updates.accountId = accountId || null;
  if (siteId != null) updates.siteId = siteId || null;
  if (status != null) updates.status = status;

  const [store] = await db
    .update(storesTable)
    .set(updates)
    .where(eq(storesTable.id, id))
    .returning();

  if (!store) { res.status(404).json({ error: "Store not found" }); return; }
  res.json(formatStore(store));
});

router.delete("/admin/stores/:id", async (req, res): Promise<void> => {
  const id = parseId(req.params.id);
  if (!id) { res.status(400).json({ error: "Invalid id" }); return; }

  await db.delete(storesTable).where(eq(storesTable.id, id));
  res.sendStatus(204);
});

router.post("/admin/stores/:id/verify", async (req, res): Promise<void> => {
  const id = parseId(req.params.id);
  if (!id) { res.status(400).json({ error: "Invalid id" }); return; }

  const [store] = await db.select().from(storesTable).where(eq(storesTable.id, id));
  if (!store) { res.status(404).json({ error: "Store not found" }); return; }

  const result = await verifyStoreToken(store);

  if (!result.valid) {
    await db
      .update(storesTable)
      .set({ status: "disabled", disabledReason: result.error ?? "Verification failed" })
      .where(eq(storesTable.id, id));
  } else {
    await db
      .update(storesTable)
      .set({ status: "active", disabledReason: null })
      .where(eq(storesTable.id, id));
  }

  res.json({ valid: result.valid, shopName: result.shopName ?? null, error: result.error ?? null });
});

function formatStore(store: typeof storesTable.$inferSelect) {
  return {
    id: store.id,
    name: store.name,
    url: store.url,
    status: store.status,
    successRate: store.successRate ?? null,
    rateLimitStatus: store.rateLimitStatus ?? null,
    disabledReason: store.disabledReason ?? null,
    createdAt: store.createdAt.toISOString(),
  };
}

function parseId(raw: string | string[]): number | null {
  const s = Array.isArray(raw) ? raw[0] : raw;
  const n = parseInt(s, 10);
  return isNaN(n) ? null : n;
}

export default router;
