import { parse } from "csv-parse/sync";
import fs from "fs";
import { eq, sql } from "drizzle-orm";
import {
  db,
  jobsTable,
  ordersTable,
  storesTable,
  customersTable,
  systemLogsTable,
  usersTable,
} from "@workspace/db";
import {
  createOrder,
  markOrderPaid,
  ensureShippingSetup,
  createProduct,
  fetchProducts,
} from "./wix";
import { sendOrderReceipt } from "./email";
import { logger } from "./logger";
import type { Store } from "@workspace/db";

interface ColumnMapping {
  customerName: string;
  email: string;
  phone?: string;
  address1: string;
  city: string;
  province?: string;
  zip?: string;
  country: string;
  productName: string;
  price: string;
  quantity: string;
  paymentMethod?: string;
}

interface UserSettings {
  supportPhone?: string | null;
  brandName?: string | null;
}

// In-memory state: jobId -> abort flag
const runningJobs = new Map<number, { abort: boolean; startedAt: number }>();
// In-memory product cache per job: jobId -> { storeid -> { productName -> { variantId } } }
const productCache = new Map<string, string>();

function productCacheKey(jobId: number, storeId: number, productName: string): string {
  return `${jobId}:${storeId}:${productName}`;
}

async function logSystem(
  level: "info" | "warn" | "error",
  category: string,
  message: string,
  context?: Record<string, unknown>,
  jobId?: number,
  userId?: number,
): Promise<void> {
  try {
    await db.insert(systemLogsTable).values({ level, category, message, context, jobId, userId });
  } catch {
    logger.error("Failed to write system log");
  }
}

async function processRow(
  jobId: number,
  rowNumber: number,
  row: Record<string, string>,
  mapping: ColumnMapping,
  stores: Store[],
  userId: number,
  userSettings: UserSettings,
  preferredStoreId?: number,
): Promise<{ success: boolean; platformOrderId?: string; storeId?: number; error?: string; receiptSent?: boolean }> {
  const customerName = row[mapping.customerName] ?? "";
  const email = row[mapping.email] ?? "";
  const phone = mapping.phone ? row[mapping.phone] : undefined;
  const address1 = row[mapping.address1] ?? "";
  const city = row[mapping.city] ?? "";
  const province = mapping.province ? row[mapping.province] : undefined;
  const zip = mapping.zip ? row[mapping.zip] : undefined;
  const country = row[mapping.country] ?? "";
  const productName = row[mapping.productName] ?? "";
  const price = parseFloat(row[mapping.price] ?? "0") || 0;
  const quantity = parseInt(row[mapping.quantity] ?? "1", 10) || 1;
  const attempts = preferredStoreId
    ? stores.filter((store) => store.id === preferredStoreId)
    : stores;
  for (const store of attempts) {
    if (store.status !== "active") continue;

    // Ensure shipping setup (per store, cached via product cache)
    const shippingKey = `shipping:${jobId}:${store.id}`;
    if (!productCache.has(shippingKey)) {
      const sh = await ensureShippingSetup(store);
      if (!sh.success) {
        if (sh.error === "COD_SETUP_FAIL") {
          await db
            .update(storesTable)
            .set({ status: "disabled", disabledReason: "Missing COD shipping zone" })
            .where(eq(storesTable.id, store.id));
        }
        continue;
      }
      productCache.set(shippingKey, "ok");
    }

    // Find/create product
    const cacheKey = productCacheKey(jobId, store.id, productName);
    let variantId = productCache.get(cacheKey);
    if (!variantId) {
      const products = await fetchProducts(store);
      const existing = products.find(
        (p) => p.title.toLowerCase() === productName.toLowerCase(),
      );
      if (existing && existing.variants[0]) {
        variantId = existing.variants[0].id;
      } else {
        const created = await createProduct(store, { title: productName, price });
        if (created.success && created.variantId) {
          variantId = created.variantId;
        } else if (created.error === "AUTH_FAIL") {
          await db
            .update(storesTable)
            .set({ status: "disabled", disabledReason: "Authentication failed" })
            .where(eq(storesTable.id, store.id));
          continue;
        }
      }
      if (variantId) productCache.set(cacheKey, variantId);
    }

    if (!variantId) {
      continue;
    }

    // Create order
    const orderResult = await createOrder(store, {
      customerName,
      email,
      phone,
      address1,
      city,
      province,
      zip,
      country,
      productTitle: productName,
      price,
      quantity,
      variantId,
    });

    if (!orderResult.success) {
      if (orderResult.error === "AUTH_FAIL") {
        await db
          .update(storesTable)
          .set({ status: "disabled", disabledReason: "Authentication failed" })
          .where(eq(storesTable.id, store.id));
      }
      continue;
    }

    const platformOrderId = orderResult.orderId!;

    // The requested automation marks the COD order paid after creation using
    // Wix's official Add Payments endpoint (offline payment record).
    const paidResult = await markOrderPaid(store, platformOrderId, price * quantity);
    if (!paidResult.success) {
      return {
        success: false,
        storeId: store.id,
        error: `markOrderPaid failed: ${paidResult.error}`,
      };
    }

    // Send receipt email (after payment marked)
    const receiptSent = await sendOrderReceipt({
      store,
      customerName,
      customerEmail: email,
      orderId: platformOrderId,
      productName,
      price,
      quantity,
      address: `${address1}, ${city}, ${country}`,
      userId,
        supportPhone: userSettings.supportPhone,
        brandName: userSettings.brandName,
    });

    // Upsert customer record
    try {
      const existing = await db
        .select()
        .from(customersTable)
        .where(sql`user_id = ${userId} and email = ${email}`)
        .limit(1);

      if (existing.length > 0) {
        await db
          .update(customersTable)
          .set({
            orderCount: existing[0].orderCount + 1,
            lastOrderAt: new Date(),
            name: customerName || existing[0].name,
            phone: phone || existing[0].phone,
            address: address1 ? `${address1}, ${city}, ${country}` : existing[0].address,
          })
          .where(eq(customersTable.id, existing[0].id));
      } else {
        await db.insert(customersTable).values({
          userId,
          email,
          name: customerName,
          phone: phone ?? null,
          address: `${address1}, ${city}, ${country}`,
          orderCount: 1,
          lastOrderAt: new Date(),
        });
      }
    } catch {
      // Customer upsert is non-critical
    }

    return { success: true, platformOrderId, storeId: store.id, receiptSent };
  }

  return { success: false, error: "All stores failed or unavailable" };
}

async function runJob(jobId: number): Promise<void> {
  const state = runningJobs.get(jobId);
  if (!state) return;

  const [job] = await db.select().from(jobsTable).where(eq(jobsTable.id, jobId));
  if (!job) return;
  const [user] = await db
    .select({ supportPhone: usersTable.supportPhone, brandName: usersTable.brandName })
    .from(usersTable)
    .where(eq(usersTable.id, job.userId));
  const userSettings: UserSettings = user ?? {};

  const mapping: ColumnMapping = JSON.parse(job.columnMapping ?? "{}");
  const storeIds: number[] = JSON.parse(job.storeIds ?? "[]");

  let stores: Store[] = [];
  if (storeIds.length > 0) {
    stores = await db
      .select()
      .from(storesTable)
      .where(sql`id = any(ARRAY[${sql.raw(storeIds.join(","))}])`);
  } else {
    stores = await db.select().from(storesTable).where(eq(storesTable.status, "active"));
  }

  if (stores.length === 0) {
    await db.update(jobsTable).set({ status: "failed" }).where(eq(jobsTable.id, jobId));
    await logSystem("error", "worker", "No active stores available", undefined, jobId, job.userId);
    runningJobs.delete(jobId);
    return;
  }

  let content: string;
  try {
    content = fs.readFileSync(job.csvStoragePath!, "utf-8");
  } catch {
    await db.update(jobsTable).set({ status: "failed" }).where(eq(jobsTable.id, jobId));
    runningJobs.delete(jobId);
    return;
  }

  const rows = parse(content, {
    columns: true,
    skip_empty_lines: true,
    bom: true,
    relax_column_count: true,
    relax_quotes: true,
  }) as Record<string, string>[];

  await db
    .update(jobsTable)
    .set({ status: "running", totalRows: rows.length })
    .where(eq(jobsTable.id, jobId));

  const startTime = Date.now();
  let processedRows = job.processedRows;
  let failedRows = job.failedRows;
  let lastStatsUpdate = Date.now();

  // One independent lane per active store. The Wix limiter in wix.ts controls
  // each lane at the documented per-store request rate, while all stores run
  // concurrently instead of falling back to four random stores.
  const counters = { processed: processedRows, failed: failedRows };
  const workerCount = Math.min(stores.length, Math.max(1, rows.length - processedRows));
  const runLane = async (store: Store, laneIndex: number): Promise<void> => {
    let i = processedRows + laneIndex;
    while (i < rows.length) {
      const currentState = runningJobs.get(jobId);
      if (!currentState || currentState.abort) return;

      const [currentJob] = await db
        .select({ status: jobsTable.status })
        .from(jobsTable)
        .where(eq(jobsTable.id, jobId));
      if (currentJob?.status === "paused" || currentJob?.status === "cancelled") return;

      const row = rows[i];
      const result = await processRow(jobId, i + 1, row, mapping, stores, job.userId, userSettings, store.id);

      const orderStatus = result.success ? "success" : "failed";
      await db.insert(ordersTable).values({
        jobId,
        storeId: result.storeId ?? null,
        rowNumber: i + 1,
        status: orderStatus,
        platformOrderId: result.platformOrderId ?? null,
        errorMessage: result.error ?? null,
        customerName: row[mapping.customerName] ?? null,
        email: row[mapping.email] ?? null,
        address: row[mapping.address1] ? `${row[mapping.address1]}, ${row[mapping.city] ?? ""}, ${row[mapping.country] ?? ""}` : null,
        productName: row[mapping.productName] ?? null,
        receiptSent: result.receiptSent ? 1 : 0,
      });
      if (result.success) counters.processed++;
      else counters.failed++;
      i += workerCount;
    }
  };
  await Promise.all(stores.slice(0, workerCount).map((store, index) => runLane(store, index)));
  processedRows = counters.processed;
  failedRows = counters.failed;

  const elapsedMin = (Date.now() - startTime) / 60_000;
  const ordersPerMinute = elapsedMin > 0 ? processedRows / elapsedMin : 0;
  const successRate = processedRows + failedRows > 0
    ? (processedRows / (processedRows + failedRows)) * 100
    : null;

  // Check final state
  const [finalJob] = await db.select({ status: jobsTable.status }).from(jobsTable).where(eq(jobsTable.id, jobId));
  const finalStatus = finalJob?.status === "paused" || finalJob?.status === "cancelled"
    ? finalJob.status
    : "completed";

  await db.update(jobsTable).set({
    status: finalStatus,
    processedRows,
    failedRows,
    ordersPerMinute,
    successRate,
    eta: 0,
  }).where(eq(jobsTable.id, jobId));

  runningJobs.delete(jobId);

  // Update store success rates
  for (const store of stores) {
    try {
      const [stats] = await db
        .select({
          total: sql<number>`count(*)`,
          success: sql<number>`count(*) filter (where status = 'success')`,
        })
        .from(ordersTable)
        .where(eq(ordersTable.storeId, store.id));

      if (Number(stats.total) > 0) {
        const rate = (Number(stats.success) / Number(stats.total)) * 100;
        await db.update(storesTable).set({ successRate: rate }).where(eq(storesTable.id, store.id));
      }
    } catch {
      // Non-critical
    }
  }
}

export function startJob(jobId: number): void {
  if (runningJobs.has(jobId)) return;
  runningJobs.set(jobId, { abort: false, startedAt: Date.now() });
  runJob(jobId).catch((err) => {
    logger.error({ err, jobId }, "Job failed with unhandled error");
    runningJobs.delete(jobId);
    db.update(jobsTable).set({ status: "failed" }).where(eq(jobsTable.id, jobId)).catch(() => {});
  });
}

export function pauseJobInWorker(jobId: number): void {
  logger.info({ jobId }, "Job paused via worker");
}

export function resumeJobInWorker(jobId: number): void {
  if (!runningJobs.has(jobId)) {
    startJob(jobId);
  }
}

export function cancelJobInWorker(jobId: number): void {
  const state = runningJobs.get(jobId);
  if (state) {
    state.abort = true;
    runningJobs.delete(jobId);
  }
}

export async function recoverOrphanedJobs(): Promise<void> {
  const orphaned = await db
    .select({ id: jobsTable.id })
    .from(jobsTable)
    .where(eq(jobsTable.status, "running"));

  for (const { id } of orphaned) {
    await db.update(jobsTable).set({ status: "pending" }).where(eq(jobsTable.id, id));
    logger.info({ jobId: id }, "Recovered orphaned job to pending");
  }
}

export function startWorkerLoop(): void {
  setInterval(async () => {
    try {
      const pending = await db
        .select()
        .from(jobsTable)
        .where(eq(jobsTable.status, "pending"));

      for (const job of pending) {
        if (!runningJobs.has(job.id)) {
          startJob(job.id);
        }
      }
    } catch (err) {
      logger.error({ err }, "Worker loop error");
    }
  }, 5_000);
}
