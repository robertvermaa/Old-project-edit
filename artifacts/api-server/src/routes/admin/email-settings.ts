import { Router, type IRouter } from "express";
import { db, emailSettingsTable } from "@workspace/db";
import { sql } from "drizzle-orm";

const router: IRouter = Router();

router.get("/admin/email-settings", async (_req, res): Promise<void> => {
  const [settings] = await db.select().from(emailSettingsTable).limit(1);
  if (!settings) {
    res.json({
      smtpHost: null,
      smtpPort: 587,
      smtpUser: null,
      smtpFrom: null,
      smtpSecure: false,
      receiptEnabled: false,
    });
    return;
  }
  res.json({
    smtpHost: settings.smtpHost,
    smtpPort: settings.smtpPort,
    smtpUser: settings.smtpUser,
    smtpFrom: settings.smtpFrom,
    smtpSecure: settings.smtpSecure === 1,
    receiptEnabled: settings.receiptEnabled === 1,
  });
});

router.put("/admin/email-settings", async (req, res): Promise<void> => {
  const { smtpHost, smtpPort, smtpUser, smtpPass, smtpFrom, smtpSecure, receiptEnabled } =
    req.body as {
      smtpHost?: string; smtpPort?: number; smtpUser?: string;
      smtpPass?: string; smtpFrom?: string; smtpSecure?: boolean; receiptEnabled?: boolean;
    };

  const updates: Record<string, unknown> = {
    updatedAt: new Date(),
  };
  if (smtpHost !== undefined) updates.smtpHost = smtpHost;
  if (smtpPort !== undefined) updates.smtpPort = Number(smtpPort);
  if (smtpUser !== undefined) updates.smtpUser = smtpUser;
  if (smtpPass !== undefined && smtpPass !== "") updates.smtpPass = smtpPass;
  if (smtpFrom !== undefined) updates.smtpFrom = smtpFrom;
  if (smtpSecure !== undefined) updates.smtpSecure = smtpSecure ? 1 : 0;
  if (receiptEnabled !== undefined) updates.receiptEnabled = receiptEnabled ? 1 : 0;

  const existing = await db.select().from(emailSettingsTable).limit(1);
  if (existing.length > 0) {
    await db.update(emailSettingsTable).set(updates).where(sql`id = ${existing[0].id}`);
  } else {
    await db.insert(emailSettingsTable).values({
      smtpHost: smtpHost ?? null,
      smtpPort: smtpPort ?? 587,
      smtpUser: smtpUser ?? null,
      smtpPass: smtpPass ?? null,
      smtpFrom: smtpFrom ?? null,
      smtpSecure: smtpSecure ? 1 : 0,
      receiptEnabled: receiptEnabled ? 1 : 0,
    });
  }

  res.json({ ok: true });
});

export default router;
