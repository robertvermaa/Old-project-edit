import { Router, type IRouter } from "express";
import bcrypt from "bcryptjs";
import { and, eq, ilike, or, sql, inArray } from "drizzle-orm";
import {
  db,
  usersTable,
  subscriptionsTable,
  storesTable,
  userStoreAssignmentsTable,
} from "@workspace/db";

const router: IRouter = Router();

router.get("/admin/users", async (req, res): Promise<void> => {
  const limit = Math.min(parseInt(String(req.query.limit ?? "50"), 10) || 50, 200);
  const offset = parseInt(String(req.query.offset ?? "0"), 10) || 0;
  const search = req.query.search as string | undefined;

  const users = await db
    .select({
      user: usersTable,
      subscription: subscriptionsTable,
    })
    .from(usersTable)
    .leftJoin(subscriptionsTable, eq(subscriptionsTable.userId, usersTable.id))
    .where(
      and(
        sql`${usersTable.deletedAt} is null`,
        search
          ? or(ilike(usersTable.email, `%${search}%`), ilike(usersTable.name, `%${search}%`))
          : undefined,
      ),
    )
    .orderBy(sql`${usersTable.createdAt} desc`)
    .limit(limit)
    .offset(offset);

  res.json(users.map(({ user, subscription }) => formatUserWithSub(user, subscription)));
});

router.post("/admin/users", async (req, res): Promise<void> => {
  const {
    email, name, password, role, status,
    planName, dailyOrderLimit, concurrentJobs, orderConcurrency, orderDelayMs,
  } = req.body as Record<string, unknown>;

  if (!email || !name || !password) {
    res.status(400).json({ error: "email, name, and password are required" });
    return;
  }

  const passwordHash = await bcrypt.hash(String(password), 10);
  const [user] = await db
    .insert(usersTable)
    .values({
      email: String(email),
      name: String(name),
      passwordHash,
      role: String(role ?? "user"),
      status: String(status ?? "active"),
    })
    .returning();

  const [sub] = await db
    .insert(subscriptionsTable)
    .values({
      userId: user.id,
      planName: String(planName ?? "Basic"),
      dailyOrderLimit: Number(dailyOrderLimit ?? 500),
      concurrentJobs: Number(concurrentJobs ?? 1),
      orderConcurrency: Number(orderConcurrency ?? 3),
      orderDelayMs: Number(orderDelayMs ?? 1000),
    })
    .returning();

  res.status(201).json(formatUserWithSub(user, sub));
});

router.get("/admin/users/:id", async (req, res): Promise<void> => {
  const id = parseId(req.params.id);
  if (!id) { res.status(400).json({ error: "Invalid id" }); return; }

  const [result] = await db
    .select({ user: usersTable, subscription: subscriptionsTable })
    .from(usersTable)
    .leftJoin(subscriptionsTable, eq(subscriptionsTable.userId, usersTable.id))
    .where(eq(usersTable.id, id));

  if (!result) { res.status(404).json({ error: "User not found" }); return; }

  const assignments = await db
    .select({ storeId: userStoreAssignmentsTable.storeId })
    .from(userStoreAssignmentsTable)
    .where(eq(userStoreAssignmentsTable.userId, id));

  const storeIds = assignments.map((a) => a.storeId);
  const stores = storeIds.length > 0
    ? await db.select().from(storesTable).where(inArray(storesTable.id, storeIds))
    : [];

  res.json({
    ...formatUserWithSub(result.user, result.subscription),
    assignedStores: stores.map((s) => ({ id: s.id, name: s.name, url: s.url, status: s.status })),
  });
});

router.put("/admin/users/:id", async (req, res): Promise<void> => {
  const id = parseId(req.params.id);
  if (!id) { res.status(400).json({ error: "Invalid id" }); return; }

  const {
    email, name, password, role, status,
    planName, dailyOrderLimit, concurrentJobs, orderConcurrency, orderDelayMs,
  } = req.body as Record<string, unknown>;

  const userUpdates: Record<string, unknown> = {};
  if (email != null) userUpdates.email = email;
  if (name != null) userUpdates.name = name;
  if (role != null) userUpdates.role = role;
  if (status != null) userUpdates.status = status;
  if (password) userUpdates.passwordHash = await bcrypt.hash(String(password), 10);

  const subUpdates: Record<string, unknown> = {};
  if (planName != null) subUpdates.planName = planName;
  if (dailyOrderLimit != null) subUpdates.dailyOrderLimit = Number(dailyOrderLimit);
  if (concurrentJobs != null) subUpdates.concurrentJobs = Number(concurrentJobs);
  if (orderConcurrency != null) subUpdates.orderConcurrency = Number(orderConcurrency);
  if (orderDelayMs != null) subUpdates.orderDelayMs = Number(orderDelayMs);

  let user: typeof usersTable.$inferSelect | undefined;
  if (Object.keys(userUpdates).length > 0) {
    const [u] = await db.update(usersTable).set(userUpdates).where(eq(usersTable.id, id)).returning();
    user = u;
  } else {
    const [u] = await db.select().from(usersTable).where(eq(usersTable.id, id));
    user = u;
  }

  if (!user) { res.status(404).json({ error: "User not found" }); return; }

  let sub: typeof subscriptionsTable.$inferSelect | undefined;
  if (Object.keys(subUpdates).length > 0) {
    const existing = await db
      .select()
      .from(subscriptionsTable)
      .where(eq(subscriptionsTable.userId, id));
    if (existing.length > 0) {
      const [s] = await db
        .update(subscriptionsTable)
        .set(subUpdates)
        .where(eq(subscriptionsTable.userId, id))
        .returning();
      sub = s;
    } else {
      const [s] = await db
        .insert(subscriptionsTable)
        .values({ userId: id, planName: "Basic", dailyOrderLimit: 500, concurrentJobs: 1, orderConcurrency: 3, orderDelayMs: 1000, ...subUpdates })
        .returning();
      sub = s;
    }
  }

  res.json(formatUserWithSub(user, sub));
});

router.delete("/admin/users/:id", async (req, res): Promise<void> => {
  const id = parseId(req.params.id);
  if (!id) { res.status(400).json({ error: "Invalid id" }); return; }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, id));
  if (!user) { res.status(404).json({ error: "User not found" }); return; }
  if (user.role === "admin") {
    res.status(403).json({ error: "Admin users cannot be deleted" });
    return;
  }
  await db.update(usersTable).set({ deletedAt: new Date() }).where(eq(usersTable.id, id));
  res.sendStatus(204);
});

router.put("/admin/users/:id/suspend", async (req, res): Promise<void> => {
  const id = parseId(req.params.id);
  if (!id) { res.status(400).json({ error: "Invalid id" }); return; }

  await db.update(usersTable).set({ status: "suspended" }).where(eq(usersTable.id, id));
  res.json({ ok: true });
});

router.put("/admin/users/:id/activate", async (req, res): Promise<void> => {
  const id = parseId(req.params.id);
  if (!id) { res.status(400).json({ error: "Invalid id" }); return; }

  await db.update(usersTable).set({ status: "active" }).where(eq(usersTable.id, id));
  res.json({ ok: true });
});

router.get("/admin/users/:id/stores", async (req, res): Promise<void> => {
  const id = parseId(req.params.id);
  if (!id) { res.status(400).json({ error: "Invalid id" }); return; }

  const assignments = await db
    .select({ storeId: userStoreAssignmentsTable.storeId })
    .from(userStoreAssignmentsTable)
    .where(eq(userStoreAssignmentsTable.userId, id));

  const storeIds = assignments.map((a) => a.storeId);
  const stores = storeIds.length > 0
    ? await db.select().from(storesTable).where(inArray(storesTable.id, storeIds))
    : [];

  res.json(stores.map((s) => ({ id: s.id, name: s.name, url: s.url, status: s.status })));
});

router.post("/admin/users/:id/stores", async (req, res): Promise<void> => {
  const id = parseId(req.params.id);
  if (!id) { res.status(400).json({ error: "Invalid id" }); return; }

  const { storeId } = req.body as { storeId?: number };
  if (!storeId) { res.status(400).json({ error: "storeId required" }); return; }

  await db
    .insert(userStoreAssignmentsTable)
    .values({ userId: id, storeId })
    .onConflictDoNothing();

  res.status(201).json({ ok: true });
});

router.delete("/admin/users/:id/stores/:storeId", async (req, res): Promise<void> => {
  const id = parseId(req.params.id);
  const storeId = parseId(req.params.storeId);
  if (!id || !storeId) { res.status(400).json({ error: "Invalid ids" }); return; }

  await db
    .delete(userStoreAssignmentsTable)
    .where(sql`user_id = ${id} and store_id = ${storeId}`);

  res.sendStatus(204);
});

function formatUserWithSub(
  user: typeof usersTable.$inferSelect,
  sub?: typeof subscriptionsTable.$inferSelect | null,
) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    status: user.status,
    lastLogin: user.lastLogin?.toISOString() ?? null,
    createdAt: user.createdAt.toISOString(),
    subscription: sub
      ? {
          id: sub.id,
          userId: sub.userId,
          planName: sub.planName,
          dailyOrderLimit: sub.dailyOrderLimit,
          concurrentJobs: sub.concurrentJobs,
          orderConcurrency: sub.orderConcurrency,
          orderDelayMs: sub.orderDelayMs,
        }
      : null,
  };
}

function parseId(raw: string | string[]): number | null {
  const s = Array.isArray(raw) ? raw[0] : raw;
  const n = parseInt(s, 10);
  return isNaN(n) ? null : n;
}

export default router;
