import { Router, type IRouter } from "express";
import { eq, and } from "drizzle-orm";
import { db, emailTemplatesTable } from "@workspace/db";
import { requireAuth } from "../middlewares/auth";

const router: IRouter = Router();

router.get("/email-templates", requireAuth, async (req, res): Promise<void> => {
  const templates = await db
    .select()
    .from(emailTemplatesTable)
    .where(eq(emailTemplatesTable.userId, req.user!.id))
    .orderBy(emailTemplatesTable.createdAt);

  res.json(
    templates.map((t) => ({
      id: t.id,
      name: t.name,
      subject: t.subject,
      body: t.body,
      isDefault: t.isDefault,
      createdAt: t.createdAt.toISOString(),
    })),
  );
});

router.post("/email-templates", requireAuth, async (req, res): Promise<void> => {
  const { name, subject, body, isDefault } = req.body as {
    name?: string; subject?: string; body?: string; isDefault?: boolean;
  };
  if (!name || !subject || body == null) {
    res.status(400).json({ error: "name, subject, and body are required" });
    return;
  }

  // If setting as default, unset others
  if (isDefault) {
    await db
      .update(emailTemplatesTable)
      .set({ isDefault: 0 })
      .where(eq(emailTemplatesTable.userId, req.user!.id));
  }

  const [template] = await db
    .insert(emailTemplatesTable)
    .values({ userId: req.user!.id, name, subject, body, isDefault: isDefault ? 1 : 0 })
    .returning();

  res.status(201).json({
    id: template.id,
    name: template.name,
    subject: template.subject,
    body: template.body,
    isDefault: template.isDefault,
    createdAt: template.createdAt.toISOString(),
  });
});

router.put("/email-templates/:id", requireAuth, async (req, res): Promise<void> => {
  const id = parseInt(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const { name, subject, body, isDefault } = req.body as {
    name?: string; subject?: string; body?: string; isDefault?: boolean;
  };

  if (isDefault) {
    await db
      .update(emailTemplatesTable)
      .set({ isDefault: 0 })
      .where(eq(emailTemplatesTable.userId, req.user!.id));
  }

  const updates: Record<string, unknown> = {};
  if (name != null) updates.name = name;
  if (subject != null) updates.subject = subject;
  if (body != null) updates.body = body;
  if (isDefault != null) updates.isDefault = isDefault ? 1 : 0;

  const [template] = await db
    .update(emailTemplatesTable)
    .set(updates)
    .where(and(eq(emailTemplatesTable.id, id), eq(emailTemplatesTable.userId, req.user!.id)))
    .returning();

  if (!template) { res.status(404).json({ error: "Template not found" }); return; }
  res.json({
    id: template.id,
    name: template.name,
    subject: template.subject,
    body: template.body,
    isDefault: template.isDefault,
    createdAt: template.createdAt.toISOString(),
  });
});

router.delete("/email-templates/:id", requireAuth, async (req, res): Promise<void> => {
  const id = parseInt(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  await db
    .delete(emailTemplatesTable)
    .where(and(eq(emailTemplatesTable.id, id), eq(emailTemplatesTable.userId, req.user!.id)));

  res.sendStatus(204);
});

export default router;
