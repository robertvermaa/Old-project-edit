import { Router, type IRouter } from "express";
import fs from "fs";
import { parse } from "csv-parse/sync";
import { and, eq, inArray } from "drizzle-orm";
import { db, storesTable, userStoreAssignmentsTable } from "@workspace/db";
import { requireAuth } from "../middlewares/auth";
import { sendWixPromotionalRecipient } from "../lib/wix";

const router: IRouter = Router();
const MAX_RECIPIENTS_PER_REQUEST = 100;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.post("/promotional-campaigns/send", requireAuth, async (req, res): Promise<void> => {
  const {
    csvKey,
    subject,
    htmlContent,
    storeIds,
    consentConfirmed,
  } = req.body as {
    csvKey?: string;
    subject?: string;
    htmlContent?: string;
    storeIds?: number[];
    consentConfirmed?: boolean;
  };

  if (!csvKey || !subject?.trim() || !htmlContent?.trim()) {
    res.status(400).json({ error: "csvKey, subject, and htmlContent are required" });
    return;
  }
  if (!consentConfirmed) {
    res.status(400).json({ error: "Marketing consent must be confirmed" });
    return;
  }
  if (!fs.existsSync(csvKey)) {
    res.status(400).json({ error: "CSV file not found or unreadable" });
    return;
  }

  let rows: Record<string, string>[];
  try {
    rows = parse(fs.readFileSync(csvKey, "utf8"), {
      columns: true,
      skip_empty_lines: true,
      bom: true,
    }) as Record<string, string>[];
  } catch {
    res.status(400).json({ error: "CSV file could not be parsed" });
    return;
  }

  const headers = Object.keys(rows[0] ?? {});
  const emailColumn = headers.find((header) => header.toLowerCase().replace(/[\s_-]/g, "") === "email");
  if (!emailColumn) {
    res.status(400).json({ error: "CSV must contain an email column" });
    return;
  }
  const nameColumn = headers.find((header) => ["name", "customername", "customer"].includes(
    header.toLowerCase().replace(/[\s_-]/g, ""),
  ));

  const recipients = new Map<string, { email: string; name?: string }>();
  for (const row of rows) {
    const email = String(row[emailColumn] ?? "").trim().toLowerCase();
    if (EMAIL_RE.test(email) && !recipients.has(email)) {
      recipients.set(email, { email, name: nameColumn ? String(row[nameColumn] ?? "").trim() : undefined });
    }
  }
  const uniqueRecipients = [...recipients.values()];
  if (uniqueRecipients.length === 0) {
    res.status(400).json({ error: "CSV contains no valid email addresses" });
    return;
  }

  const assignments = req.user!.role === "admin"
    ? await db.select({ storeId: storesTable.id }).from(storesTable)
    : await db
      .select({ storeId: userStoreAssignmentsTable.storeId })
      .from(userStoreAssignmentsTable)
      .where(eq(userStoreAssignmentsTable.userId, req.user!.id));
  const assignedIds = assignments.map((assignment) => assignment.storeId);
  const requestedIds = (storeIds ?? []).filter((id) => Number.isInteger(id));
  const selectedIds = requestedIds.length
    ? requestedIds.filter((id) => assignedIds.includes(id))
    : assignedIds;
  if (requestedIds.some((id) => !assignedIds.includes(id))) {
    res.status(403).json({ error: "One or more selected stores are not assigned to this user" });
    return;
  }
  if (selectedIds.length === 0) {
    res.status(400).json({ error: "No assigned stores are available" });
    return;
  }
  const stores = await db
    .select()
    .from(storesTable)
    .where(and(inArray(storesTable.id, selectedIds), eq(storesTable.status, "active")));
  if (stores.length === 0) {
    res.status(400).json({ error: "No selected stores are active" });
    return;
  }

  // Personalize each recipient and keep every transmission idempotent.
  // Wix accepts up to 100 recipients per request; this implementation uses
  // one recipient per request so names and idempotency keys stay unique.
  const results: Array<{ email: string; success: boolean; error?: string; storeId: number }> = [];
  for (let index = 0; index < uniqueRecipients.length; index++) {
    const recipient = uniqueRecipients[index];
    const store = stores[index % stores.length];
    const result = await sendWixPromotionalRecipient(store, {
      recipientEmail: recipient.email,
      recipientName: recipient.name,
      subject: subject.trim(),
      htmlContent: htmlContent.trim(),
      idempotencyKey: toUuid(`${req.user!.id}:${subject}:${recipient.email}`),
    });
    results.push({ email: recipient.email, success: result.success, error: result.error, storeId: store.id });
  }

  const sent = results.filter((result) => result.success).length;
  res.status(202).json({
    totalRecipients: uniqueRecipients.length,
    uniqueRecipients: uniqueRecipients.length,
    sent,
    failed: results.length - sent,
    maxRecipientsPerRequest: MAX_RECIPIENTS_PER_REQUEST,
    storeIds: stores.map((store) => store.id),
    results,
  });
});

function toUuid(value: string): string {
  const hex = Array.from(new TextEncoder().encode(value))
    .reduce((hash, byte) => `${hash}${byte.toString(16).padStart(2, "0")}`, "");
  const padded = (hex + "0".repeat(32)).slice(0, 32);
  return `${padded.slice(0, 8)}-${padded.slice(8, 12)}-4${padded.slice(13, 16)}-8${padded.slice(17, 20)}-${padded.slice(20, 32)}`;
}

export default router;