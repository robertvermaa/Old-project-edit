import { Router, type IRouter } from "express";
import { eq, sql } from "drizzle-orm";
import { db, catalogProductsTable, storesTable } from "@workspace/db";
import { createProduct } from "../../lib/wix";

const router: IRouter = Router();

router.get("/admin/catalog-products", async (req, res): Promise<void> => {
  const limit = Math.min(parseInt(String(req.query.limit ?? "100"), 10) || 100, 500);
  const offset = parseInt(String(req.query.offset ?? "0"), 10) || 0;

  const products = await db
    .select()
    .from(catalogProductsTable)
    .orderBy(sql`${catalogProductsTable.createdAt} desc`)
    .limit(limit)
    .offset(offset);

  res.json(products.map(formatProduct));
});

router.post("/admin/catalog-products", async (req, res): Promise<void> => {
  const { name, price, compareAtPrice, imageUrl, sku, tags } = req.body as {
    name?: string; price?: string; compareAtPrice?: string;
    imageUrl?: string; sku?: string; tags?: string[];
  };

  if (!name || !price) {
    res.status(400).json({ error: "name and price are required" });
    return;
  }

  const [product] = await db
    .insert(catalogProductsTable)
    .values({
      name, price,
      compareAtPrice: compareAtPrice ?? null,
      imageUrl: imageUrl ?? null,
      sku: sku ?? null,
      tags: tags ? JSON.stringify(tags) : null,
    })
    .returning();

  res.status(201).json(formatProduct(product));
});

router.put("/admin/catalog-products/:id", async (req, res): Promise<void> => {
  const id = parseId(req.params.id);
  if (!id) { res.status(400).json({ error: "Invalid id" }); return; }

  const { name, price, compareAtPrice, imageUrl, sku, tags } = req.body as Record<string, unknown>;
  const updates: Record<string, unknown> = {};
  if (name != null) updates.name = name;
  if (price != null) updates.price = price;
  if (compareAtPrice !== undefined) updates.compareAtPrice = compareAtPrice;
  if (imageUrl !== undefined) updates.imageUrl = imageUrl;
  if (sku !== undefined) updates.sku = sku;
  if (tags !== undefined) updates.tags = Array.isArray(tags) ? JSON.stringify(tags) : null;

  const [product] = await db
    .update(catalogProductsTable)
    .set(updates)
    .where(eq(catalogProductsTable.id, id))
    .returning();

  if (!product) { res.status(404).json({ error: "Product not found" }); return; }
  res.json(formatProduct(product));
});

router.delete("/admin/catalog-products/:id", async (req, res): Promise<void> => {
  const id = parseId(req.params.id);
  if (!id) { res.status(400).json({ error: "Invalid id" }); return; }

  await db.delete(catalogProductsTable).where(eq(catalogProductsTable.id, id));
  res.sendStatus(204);
});

router.post("/admin/catalog-products/:id/push", async (req, res): Promise<void> => {
  const id = parseId(req.params.id);
  if (!id) { res.status(400).json({ error: "Invalid id" }); return; }

  const { storeIds } = req.body as { storeIds?: number[] };
  if (!storeIds?.length) { res.status(400).json({ error: "storeIds required" }); return; }

  const [product] = await db.select().from(catalogProductsTable).where(eq(catalogProductsTable.id, id));
  if (!product) { res.status(404).json({ error: "Product not found" }); return; }

  let pushed = 0;
  const errors: string[] = [];

  for (const storeId of storeIds) {
    const [store] = await db.select().from(storesTable).where(eq(storesTable.id, storeId));
    if (!store) { errors.push(`Store ${storeId} not found`); continue; }

    const result = await createProduct(store, {
      title: product.name,
      price: parseFloat(product.price) || 0,
      compareAtPrice: product.compareAtPrice ? parseFloat(product.compareAtPrice) : undefined,
      imageUrl: product.imageUrl ?? undefined,
      sku: product.sku ?? undefined,
    });

    if (result.success) pushed++;
    else errors.push(`Store ${storeId}: ${result.error}`);
  }

  res.json({ pushed, errors });
});

function formatProduct(p: typeof catalogProductsTable.$inferSelect) {
  return {
    id: p.id,
    name: p.name,
    price: p.price,
    compareAtPrice: p.compareAtPrice ?? null,
    imageUrl: p.imageUrl ?? null,
    sku: p.sku ?? null,
    tags: p.tags ? JSON.parse(p.tags) : [],
    createdAt: p.createdAt.toISOString(),
  };
}

function parseId(raw: string | string[]): number | null {
  const s = Array.isArray(raw) ? raw[0] : raw;
  const n = parseInt(s, 10);
  return isNaN(n) ? null : n;
}

export default router;
