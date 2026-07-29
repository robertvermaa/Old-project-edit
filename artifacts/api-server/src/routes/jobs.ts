import { Router, type IRouter } from "express";
import multer from "multer";
import fs from "fs";
import path from "path";
import { parse } from "csv-parse/sync";
import { eq, and, sql } from "drizzle-orm";
import { db, jobsTable, ordersTable, storesTable } from "@workspace/db";
import { requireAuth } from "../middlewares/auth";
import { startJob, pauseJobInWorker, resumeJobInWorker, cancelJobInWorker } from "../lib/worker";

const UPLOADS_DIR = process.env.UPLOADS_DIR ?? "/tmp/wix-uploads";
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const unique = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    cb(null, `${unique}${path.extname(file.originalname)}`);
  },
});
const upload = multer({ storage, limits: { fileSize: 50 * 1024 * 1024 } });

const router: IRouter = Router();

// CSV upload
router.post("/jobs/csv-upload", requireAuth, upload.single("file"), async (req, res): Promise<void> => {
  if (!req.file) {
    res.status(400).json({ error: "No file uploaded" });
    return;
  }
  try {
    const content = fs.readFileSync(req.file.path, "utf-8").replace(/^\uFEFF/, "");
    const rows = parse(content, {
      columns: true,
      skip_empty_lines: true,
      bom: true,
      relax_column_count: true,
      relax_quotes: true,
      to_line: 6,
    }) as Record<string, string>[];
    const headers = rows.length > 0 ? Object.keys(rows[0]) : [];
    const previewRows = rows.slice(0, 5).map((r) => headers.map((h) => r[h] ?? ""));
    res.json({ csvKey: req.file.path, headers, previewRows });
  } catch (err) {
    res.status(400).json({ error: `Failed to parse CSV: ${String(err)}` });
  }
});

// List jobs
router.get("/jobs", requireAuth, async (req, res): Promise<void> => {
  const limit = Math.min(parseInt(String(req.query.limit ?? "50"), 10) || 50, 200);
  const offset = parseInt(String(req.query.offset ?? "0"), 10) || 0;

  const jobs = await db
    .select()
    .from(jobsTable)
    .where(eq(jobsTable.userId, req.user!.id))
    .orderBy(sql`${jobsTable.createdAt} desc`)
    .limit(limit)
    .offset(offset);

  res.json(jobs.map(formatJob));
});

// Create job
router.post("/jobs", requireAuth, async (req, res): Promise<void> => {
  const { name, csvKey, storeIds, columnMapping } = req.body as {
    name?: string;
    csvKey?: string;
    storeIds?: number[];
    columnMapping?: Record<string, string>;
  };

  if (!name || !csvKey || !columnMapping) {
    res.status(400).json({ error: "name, csvKey, and columnMapping are required" });
    return;
  }

  let totalRows = 0;
  try {
    const content = fs.readFileSync(csvKey, "utf-8");
    const rows = parse(content, {
      columns: true,
      skip_empty_lines: true,
      bom: true,
      relax_column_count: true,
      relax_quotes: true,
    }) as unknown[];
    totalRows = rows.length;
  } catch {
    res.status(400).json({ error: "CSV file not found or unreadable" });
    return;
  }

  const [job] = await db
    .insert(jobsTable)
    .values({
      userId: req.user!.id,
      name,
      status: "pending",
      totalRows,
      csvStoragePath: csvKey,
      columnMapping: JSON.stringify(columnMapping),
      storeIds: JSON.stringify(storeIds ?? []),
    })
    .returning();

  startJob(job.id);
  res.status(201).json(formatJob(job));
});

// Get job
router.get("/jobs/:id", requireAuth, async (req, res): Promise<void> => {
  const id = parseId(req.params.id);
  if (!id) { res.status(400).json({ error: "Invalid id" }); return; }

  const [job] = await db
    .select()
    .from(jobsTable)
    .where(and(eq(jobsTable.id, id), eq(jobsTable.userId, req.user!.id)));

  if (!job) { res.status(404).json({ error: "Job not found" }); return; }
  res.json(formatJob(job));
});

// Pause job
router.put("/jobs/:id/pause", requireAuth, async (req, res): Promise<void> => {
  const id = parseId(req.params.id);
  if (!id) { res.status(400).json({ error: "Invalid id" }); return; }

  await db.update(jobsTable).set({ status: "paused" }).where(eq(jobsTable.id, id));
  pauseJobInWorker(id);
  res.json({ ok: true });
});

// Resume job
router.put("/jobs/:id/resume", requireAuth, async (req, res): Promise<void> => {
  const id = parseId(req.params.id);
  if (!id) { res.status(400).json({ error: "Invalid id" }); return; }

  await db.update(jobsTable).set({ status: "pending" }).where(eq(jobsTable.id, id));
  resumeJobInWorker(id);
  res.json({ ok: true });
});

// Cancel job
router.put("/jobs/:id/cancel", requireAuth, async (req, res): Promise<void> => {
  const id = parseId(req.params.id);
  if (!id) { res.status(400).json({ error: "Invalid id" }); return; }

  await db.update(jobsTable).set({ status: "cancelled" }).where(eq(jobsTable.id, id));
  cancelJobInWorker(id);
  res.json({ ok: true });
});

// Get job orders
router.get("/jobs/:id/orders", requireAuth, async (req, res): Promise<void> => {
  const id = parseId(req.params.id);
  if (!id) { res.status(400).json({ error: "Invalid id" }); return; }

  const limit = Math.min(parseInt(String(req.query.limit ?? "100"), 10) || 100, 500);
  const offset = parseInt(String(req.query.offset ?? "0"), 10) || 0;
  const statusFilter = req.query.status as string | undefined;

  const [job] = await db
    .select({ id: jobsTable.id })
    .from(jobsTable)
    .where(and(eq(jobsTable.id, id), eq(jobsTable.userId, req.user!.id)));
  if (!job) { res.status(404).json({ error: "Job not found" }); return; }

  const query = db
    .select({
      order: ordersTable,
      storeName: storesTable.name,
    })
    .from(ordersTable)
    .leftJoin(storesTable, eq(storesTable.id, ordersTable.storeId))
    .where(
      statusFilter
        ? and(eq(ordersTable.jobId, id), eq(ordersTable.status, statusFilter))
        : eq(ordersTable.jobId, id),
    );

  const orders = await query
    .orderBy(sql`${ordersTable.rowNumber} asc`)
    .limit(limit)
    .offset(offset);

  res.json(
    orders.map(({ order, storeName }) => ({
      id: order.id,
      jobId: order.jobId,
      storeId: order.storeId ?? null,
      storeName: storeName ?? null,
      rowNumber: order.rowNumber,
      status: order.status,
      platformOrderId: order.platformOrderId ?? null,
      errorMessage: order.errorMessage ?? null,
      customerName: order.customerName ?? null,
      email: order.email ?? null,
      address: order.address ?? null,
      productName: order.productName ?? null,
      receiptSent: order.receiptSent,
      createdAt: order.createdAt.toISOString(),
    })),
  );
});

function parseId(raw: string | string[]): number | null {
  const s = Array.isArray(raw) ? raw[0] : raw;
  const n = parseInt(s, 10);
  return isNaN(n) ? null : n;
}

function formatJob(job: typeof jobsTable.$inferSelect) {
  return {
    id: job.id,
    userId: job.userId,
    name: job.name,
    status: job.status,
    totalRows: job.totalRows,
    processedRows: job.processedRows,
    failedRows: job.failedRows,
    successRate: job.successRate ?? null,
    ordersPerMinute: job.ordersPerMinute ?? null,
    eta: job.eta ?? null,
    csvStoragePath: job.csvStoragePath ?? null,
    createdAt: job.createdAt.toISOString(),
    updatedAt: job.updatedAt.toISOString(),
  };
}

export default router;
