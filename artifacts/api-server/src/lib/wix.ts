import { Store } from "@workspace/db";
import { logger } from "./logger";

// TokenBucket rate limiter: 2.5 requests/second per store
class TokenBucket {
  private tokens: number;
  private lastRefill: number;
  private readonly maxTokens: number;
  private readonly refillRatePerMs: number;

  constructor(requestsPerSecond: number) {
    this.maxTokens = requestsPerSecond;
    this.tokens = requestsPerSecond;
    this.lastRefill = Date.now();
    this.refillRatePerMs = requestsPerSecond / 1000;
  }

  async acquire(): Promise<void> {
    while (true) {
      const now = Date.now();
      const elapsed = now - this.lastRefill;
      this.tokens = Math.min(this.maxTokens, this.tokens + elapsed * this.refillRatePerMs);
      this.lastRefill = now;
      if (this.tokens >= 1) {
        this.tokens -= 1;
        return;
      }
      const waitMs = Math.ceil((1 - this.tokens) / this.refillRatePerMs);
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
  }
}

const rateLimiters = new Map<number, TokenBucket>();
function getRateLimiter(storeId: number): TokenBucket {
  if (!rateLimiters.has(storeId)) {
    rateLimiters.set(storeId, new TokenBucket(2.5));
  }
  return rateLimiters.get(storeId)!;
}

async function wixFetch(
  store: Store,
  path: string,
  options: RequestInit = {},
): Promise<{ ok: boolean; status: number; data: unknown }> {
  await getRateLimiter(store.id).acquire();
  // Wix REST APIs are served from wixapis.com. The store URL is the site's
  // public URL and must not be used as the API host.
  const url = `https://www.wixapis.com${path}`;
  // Wix API keys are sent raw, while OAuth/application tokens such as IST.*
  // must use the Bearer scheme. The token prefix is the reliable discriminator
  // here; accountId alone must not force API-key mode.
  const isOAuthToken =
    store.apiToken.startsWith("IST.") ||
    store.apiToken.startsWith("Oauth") ||
    store.apiToken.startsWith("oauth");
  const authorization = isOAuthToken
    ? `Bearer ${store.apiToken}`
    : store.apiToken;
  const res = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: authorization,
      // API keys need exactly one Wix context header. OAuth tokens carry the
      // tenant context and must not be accompanied by an API-key context header.
      ...(!isOAuthToken && store.accountId
        ? { "wix-account-id": store.accountId }
        : {}),
      ...(isOAuthToken && store.siteId
        ? { "wix-site-id": store.siteId }
        : {}),
      ...(options.headers ?? {}),
    },
  });
  let data: unknown = null;
  try {
    const text = await res.text();
    if (text) data = JSON.parse(text);
  } catch {
    // ignore parse errors
  }
  if (!res.ok) {
    logger.warn({ path, status: res.status }, "Wix API request failed");
  }
  return { ok: res.ok, status: res.status, data };
}

export interface OrderData {
  customerName: string;
  email: string;
  phone?: string;
  address1: string;
  city: string;
  province?: string;
  zip?: string;
  country: string;
  productTitle: string;
  price: number;
  quantity: number;
  variantId?: string;
}

export async function verifyStoreToken(
  store: Store,
): Promise<{ valid: boolean; shopName?: string; error?: string }> {
  const { ok, status, data } = await wixFetch(store, "/site-properties/v4/properties");
  if (ok) {
    const response = data as Record<string, unknown>;
    const properties = (response?.properties ?? {}) as Record<string, unknown>;
    const address = (properties?.address ?? {}) as Record<string, unknown>;
    const shopName =
      (properties?.name as string | undefined) ??
      (properties?.siteName as string | undefined) ??
      (address?.businessName as string | undefined);
    return { valid: true, shopName };
  }
  if (status === 401) return { valid: false, error: "Invalid or expired Wix access token (HTTP 401)" };
  if (status === 403) return { valid: false, error: "Token lacks the required Wix site permissions (HTTP 403)" };
  if (status === 404) return { valid: false, error: "Wix site-properties endpoint not found (HTTP 404)" };
  return { valid: false, error: `Wix verification failed (HTTP ${status})` };
}

export async function fetchProducts(
  store: Store,
): Promise<Array<{ id: string; title: string; price: string; sku: string; variants: { id: string }[] }>> {
  const results: unknown[] = [];
  let cursor: string | undefined;
  do {
    const path = `/api/v1/products?limit=250${cursor ? `&cursor=${cursor}` : ""}`;
    const { ok, data } = await wixFetch(store, path);
    if (!ok) break;
    const d = data as Record<string, unknown>;
    const items = (d?.products as unknown[]) ?? [];
    results.push(...items);
    cursor = d?.nextCursor as string | undefined;
  } while (cursor);
  return results as ReturnType<typeof fetchProducts> extends Promise<infer T> ? T : never;
}

export async function createProduct(
  store: Store,
  productData: {
    title: string;
    price: number;
    compareAtPrice?: number;
    imageUrl?: string;
    sku?: string;
  },
): Promise<{ success: boolean; productId?: string; variantId?: string; error?: string }> {
  const body: Record<string, unknown> = {
    name: productData.title,
    price: productData.price,
    visible: true,
    stock: { trackInventory: false },
  };
  if (productData.compareAtPrice) body.comparePrice = productData.compareAtPrice;
  if (productData.imageUrl) body.media = [{ url: productData.imageUrl }];
  if (productData.sku) body.sku = productData.sku;

  const { ok, status, data } = await wixFetch(store, "/api/v1/products", {
    method: "POST",
    body: JSON.stringify(body),
  });

  if (ok) {
    const d = data as Record<string, unknown>;
    const product = d?.product as Record<string, unknown> | undefined;
    const variants = product?.variants as Array<{ id: string }> | undefined;
    return {
      success: true,
      productId: product?.id as string | undefined,
      variantId: variants?.[0]?.id,
    };
  }
  if (status === 401 || status === 403) return { success: false, error: "AUTH_FAIL" };
  return { success: false, error: `HTTP ${status}` };
}

export async function ensureShippingSetup(
  store: Store,
): Promise<{ success: boolean; error?: string }> {
  const { ok, data } = await wixFetch(store, "/api/v1/shipping-zones");
  if (!ok) return { success: false, error: "FETCH_FAIL" };

  const d = data as Record<string, unknown>;
  const zones = (d?.shippingZones as unknown[]) ?? [];
  const hasCod = zones.some((z) => {
    const zone = z as Record<string, unknown>;
    const methods = (zone?.shippingMethods as unknown[]) ?? [];
    return methods.some((m) => {
      const method = m as Record<string, unknown>;
      return (method?.type as string)?.toLowerCase().includes("cod") ||
        (method?.name as string)?.toLowerCase().includes("cod") ||
        (method?.name as string)?.toLowerCase().includes("cash");
    });
  });

  if (hasCod) return { success: true };

  const createRes = await wixFetch(store, "/api/v1/shipping-zones", {
    method: "POST",
    body: JSON.stringify({
      name: "COD Shipping",
      region: { countries: ["*"] },
      shippingMethods: [
        {
          name: "Cash on Delivery",
          type: "FLAT_RATE",
          enabled: true,
          fee: { rate: 0 },
        },
      ],
    }),
  });

  if (!createRes.ok) return { success: false, error: "COD_SETUP_FAIL" };
  return { success: true };
}

export async function createOrder(
  store: Store,
  orderData: OrderData,
): Promise<{ success: boolean; orderId?: string; error?: string }> {
  const { ok, status, data } = await wixFetch(store, "/api/v1/orders", {
    method: "POST",
    body: JSON.stringify({
      customer: {
        email: orderData.email,
        phone: orderData.phone,
        firstName: orderData.customerName.split(" ")[0] ?? orderData.customerName,
        lastName: orderData.customerName.split(" ").slice(1).join(" ") || undefined,
        address: {
          addressLine: orderData.address1,
          city: orderData.city,
          subdivision: orderData.province,
          postalCode: orderData.zip,
          country: orderData.country,
        },
      },
      shippingInfo: {
        deliveryOption: "COD",
        shipmentDetails: {
          address: {
            addressLine: orderData.address1,
            city: orderData.city,
            subdivision: orderData.province,
            postalCode: orderData.zip,
            country: orderData.country,
          },
        },
      },
      lineItems: [
        {
          name: orderData.productTitle,
          quantity: orderData.quantity,
          price: orderData.price,
          variantId: orderData.variantId,
        },
      ],
      paymentStatus: "PENDING",
    }),
  });
  if (ok) {
    const d = data as Record<string, unknown>;
    const order = (d?.order ?? d) as Record<string, unknown>;
    return { success: true, orderId: order?.id as string };
  }
  if (status === 401 || status === 403) return { success: false, error: "AUTH_FAIL" };
  return { success: false, error: `HTTP ${status}` };
}

export async function markOrderPaid(
  store: Store,
  orderId: string,
): Promise<{ success: boolean; error?: string }> {
  const { ok, status } = await wixFetch(store, `/api/v1/orders/${orderId}/payment/success`, {
    method: "POST",
    body: JSON.stringify({}),
  });
  if (ok) return { success: true };
  if (status === 401 || status === 403) return { success: false, error: "AUTH_FAIL" };
  return { success: false, error: `HTTP ${status}` };
}

/**
 * Send a triggered email receipt via Wix's email API.
 * Requires a triggered email template configured in the Wix dashboard.
 */
export async function sendWixTriggeredEmail(
  store: Store,
  recipientEmail: string,
  variables: Record<string, string>,
  emailKey?: string,
): Promise<{ success: boolean; error?: string }> {
  const key = emailKey ?? "order-receipt";
  const { ok, status } = await wixFetch(store, "/v1/triggered-emails", {
    method: "POST",
    body: JSON.stringify({
      emailId: key,
      to: { email: recipientEmail },
      variables,
    }),
  });
  if (ok) return { success: true };
  return { success: false, error: `HTTP ${status}` };
}
