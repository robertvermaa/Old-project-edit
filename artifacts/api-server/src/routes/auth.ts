import { Router, type IRouter } from "express";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db, usersTable, subscriptionsTable } from "@workspace/db";
import { signToken } from "../lib/jwt";
import { requireAuth } from "../middlewares/auth";

const router: IRouter = Router();

router.post("/auth/login", async (req, res): Promise<void> => {
  const { email, password } = req.body as { email?: string; password?: string };
  if (!email || !password) {
    res.status(400).json({ error: "Email and password required" });
    return;
  }

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.email, email));

  if (!user || user.deletedAt) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }

  if (user.status === "suspended") {
    res.status(401).json({ error: "Account suspended" });
    return;
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }

  await db
    .update(usersTable)
    .set({ lastLogin: new Date() })
    .where(eq(usersTable.id, user.id));

  const token = signToken({ id: user.id, email: user.email, role: user.role });

  const [sub] = await db
    .select()
    .from(subscriptionsTable)
    .where(eq(subscriptionsTable.userId, user.id));

  res.json({
    token,
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      supportPhone: user.supportPhone ?? null,
      brandName: user.brandName ?? null,
      role: user.role,
      status: user.status,
      lastLogin: user.lastLogin?.toISOString() ?? null,
      createdAt: user.createdAt.toISOString(),
      subscription: sub ?? null,
    },
  });
});

router.get("/auth/me", requireAuth, async (req, res): Promise<void> => {
  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, req.user!.id));

  if (!user || user.deletedAt) {
    res.status(401).json({ error: "User not found" });
    return;
  }

  const [sub] = await db
    .select()
    .from(subscriptionsTable)
    .where(eq(subscriptionsTable.userId, user.id));

  res.json({
    id: user.id,
    email: user.email,
    name: user.name,
      supportPhone: user.supportPhone ?? null,
      brandName: user.brandName ?? null,
    role: user.role,
    status: user.status,
    lastLogin: user.lastLogin?.toISOString() ?? null,
    createdAt: user.createdAt.toISOString(),
    subscription: sub ?? null,
  });
});

router.put("/auth/profile", requireAuth, async (req, res): Promise<void> => {
  const body = req.body as { supportPhone?: string; brandName?: string };
  const supportPhone = typeof body.supportPhone === "string"
    ? body.supportPhone.trim().slice(0, 40)
    : undefined;
  const brandName = typeof body.brandName === "string"
    ? body.brandName.trim().slice(0, 80)
    : undefined;

  if (supportPhone !== undefined && supportPhone && !/^[+0-9().\-\s]+$/.test(supportPhone)) {
    res.status(400).json({ error: "Support phone contains invalid characters" });
    return;
  }

  const updates: Partial<typeof usersTable.$inferInsert> = {};
  if (supportPhone !== undefined) updates.supportPhone = supportPhone || null;
  if (brandName !== undefined) updates.brandName = brandName || null;
  if (Object.keys(updates).length === 0) {
    res.status(400).json({ error: "No profile settings provided" });
    return;
  }

  const [updated] = await db
    .update(usersTable)
    .set(updates)
    .where(eq(usersTable.id, req.user!.id))
    .returning();
  res.json({
    id: updated.id,
    email: updated.email,
    name: updated.name,
    supportPhone: updated.supportPhone ?? null,
    brandName: updated.brandName ?? null,
    role: updated.role,
    status: updated.status,
    lastLogin: updated.lastLogin?.toISOString() ?? null,
    createdAt: updated.createdAt.toISOString(),
  });
});

export default router;
