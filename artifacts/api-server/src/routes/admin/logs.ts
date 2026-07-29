import { Router, type IRouter } from "express";
import { ilike, sql } from "drizzle-orm";
import { db, systemLogsTable, auditLogsTable } from "@workspace/db";

const router: IRouter = Router();

router.get("/admin/logs", async (req, res): Promise<void> => {
  const limit = Math.min(parseInt(String(req.query.limit ?? "100"), 10) || 100, 500);
  const offset = parseInt(String(req.query.offset ?? "0"), 10) || 0;
  const level = req.query.level as string | undefined;
  const category = req.query.category as string | undefined;
  const search = req.query.search as string | undefined;

  const conditions: string[] = [];
  if (level) conditions.push(`level = '${level.replace(/'/g, "''")}'`);
  if (category) conditions.push(`category = '${category.replace(/'/g, "''")}'`);
  if (search) conditions.push(`message ilike '%${search.replace(/'/g, "''")}%'`);

  const whereClause = conditions.length > 0 ? conditions.join(" and ") : "true";

  const logs = await db
    .select()
    .from(systemLogsTable)
    .where(sql.raw(whereClause))
    .orderBy(sql`${systemLogsTable.createdAt} desc`)
    .limit(limit)
    .offset(offset);

  res.json(
    logs.map((l) => ({
      id: l.id,
      level: l.level,
      category: l.category,
      message: l.message,
      context: l.context,
      jobId: l.jobId,
      userId: l.userId,
      createdAt: l.createdAt.toISOString(),
    })),
  );
});

router.get("/admin/audit-logs", async (req, res): Promise<void> => {
  const limit = Math.min(parseInt(String(req.query.limit ?? "100"), 10) || 100, 500);
  const offset = parseInt(String(req.query.offset ?? "0"), 10) || 0;

  const logs = await db
    .select()
    .from(auditLogsTable)
    .orderBy(sql`${auditLogsTable.createdAt} desc`)
    .limit(limit)
    .offset(offset);

  res.json(
    logs.map((l) => ({
      id: l.id,
      userId: l.userId,
      action: l.action,
      resourceType: l.resourceType,
      resourceId: l.resourceId,
      context: l.context,
      createdAt: l.createdAt.toISOString(),
    })),
  );
});

export default router;
