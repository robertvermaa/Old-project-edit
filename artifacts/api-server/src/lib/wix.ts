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
    const errorData = data as Record<string, unknown> | null;
    const details = errorData?.details as Record<string, unknown> | undefined;
    logger.warn({
      path,
      status: res.status,
      wixCode: typeof errorData?.code === "string" ? errorData.code : undefined,
      wixMessage: typeof errorData?.message === "string" ? errorData.message : undefined,
      fieldViolations: Array.isArray(details?.violations) ? details.violations : undefined,
    }, "Wix API request failed");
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
  const { ok, data } = await wixFetch(store, "/stores/v3/products/query", {
    method: "POST",
    body: JSON.stringify({ query: { paging: { limit: 100 } } }),
  });
  if (!ok) return [];
  const d = data as Record<string, unknown>;
  const items = (d?.products ?? d?.items ?? []) as Array<Record<string, unknown>>;
  return items.map((product) => {
    const variantsInfo = (product.variantsInfo ?? {}) as Record<string, unknown>;
    const variants = (variantsInfo.variants ?? product.variants ?? []) as Array<Record<string, unknown>>;
    const price = (variants[0]?.price ?? {}) as Record<string, unknown>;
    const actualPrice = (price.actualPrice ?? price) as Record<string, unknown>;
    return {
      id: String(product.id ?? ""),
      title: String(product.name ?? product.title ?? ""),
      price: String(actualPrice.amount ?? ""),
      sku: String(variants[0]?.sku ?? ""),
      variants: variants.map((variant) => ({ id: String(variant.id ?? "") })),
    };
  });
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
    product: {
      name: productData.title,
      productType: "PHYSICAL",
      physicalProperties: {
        pricePerUnit: { measurementUnit: 6, quantity: 1 },
      },
      variantsInfo: {
        variants: [
          {
            price: {
              actualPrice: {
                amount: String(productData.price),
                currency: "USD",
              },
            },
            physicalProperties: {
              pricePerUnit: {
                settings: {
                  measurementUnit: 6,
                  quantity: 1,
                },
              },
              productDimensions: { unit: "IN" },
              packageDimensions: { unit: "IN" },
            },
          },
        ],
      },
    },
  };
  const product = body.product as Record<string, unknown>;
  if (productData.sku) {
    const variantsInfo = product.variantsInfo as Record<string, unknown>;
    const variants = variantsInfo.variants as Array<Record<string, unknown>>;
    variants[0].sku = productData.sku;
  }

  const { ok, status, data } = await wixFetch(store, "/stores/v3/products", {
    method: "POST",
    body: JSON.stringify(body),
  });

  if (ok) {
    const d = data as Record<string, unknown>;
    const createdProduct = (d?.product ?? d) as Record<string, unknown>;
    const variantsInfo = (createdProduct?.variantsInfo ?? {}) as Record<string, unknown>;
    const variants = (variantsInfo.variants ?? createdProduct?.variants) as Array<{ id: string }> | undefined;
    return {
      success: true,
      productId: createdProduct?.id as string | undefined,
      variantId: variants?.[0]?.id,
    };
  }
  if (status === 401 || status === 403) return { success: false, error: "AUTH_FAIL" };
  return { success: false, error: `HTTP ${status}` };
}

export async function ensureShippingSetup(
  store: Store,
): Promise<{ success: boolean; error?: string }> {
  // Wix's legacy /api/v1/shipping-zones endpoint is not part of the current
  // public REST API. Shipping zones/rates are represented by delivery
  // profiles, regions, and carriers.
  const { ok, status } = await wixFetch(store, "/ecom/v1/delivery-profiles/query", {
    method: "POST",
    body: JSON.stringify({ query: { paging: { limit: 100 } } }),
  });
  if (!ok) {
    if (status === 401 || status === 403) return { success: false, error: "AUTH_FAIL" };
    return { success: false, error: `DELIVERY_PROFILE_QUERY_HTTP_${status}` };
  }
  // COD is a payment concept in Wix, not a standalone shipping-zone object.
  // The order remains unpaid; an existing delivery profile is sufficient for
  // this phase. Adding a carrier requires a selected delivery region and the
  // account's configured carrier/rate schema.
  return { success: true };
}

export async function createOrder(
  store: Store,
  orderData: OrderData,
): Promise<{ success: boolean; orderId?: string; error?: string }> {
  const total = (orderData.price * orderData.quantity).toFixed(2);
  const { ok, status, data } = await wixFetch(store, "/ecom/v1/orders", {
    method: "POST",
    body: JSON.stringify({
      order: {
        lineItems: [
          {
            productName: { original: orderData.productTitle },
            catalogReference: {
              catalogItemId: orderData.variantId ?? orderData.productTitle,
              appId: "215238eb-22a5-4c36-9e7b-e7c08025e04e",
            },
            itemType: { preset: "PHYSICAL" },
            quantity: orderData.quantity,
            price: { amount: total, currency: "USD" },
            taxInfo: {
              taxableAmount: { amount: total, currency: "USD" },
              taxAmount: { amount: "0.00", currency: "USD" },
              taxRate: "0",
              taxIncludedInPrice: false,
            },
            paymentOption: "FULL_PAYMENT_OFFLINE",
          },
        ],
        buyerInfo: {
          email: orderData.email,
          firstName: orderData.customerName.split(" ")[0] ?? orderData.customerName,
          lastName: orderData.customerName.split(" ").slice(1).join(" ") || undefined,
          ...(orderData.phone ? { contactDetails: { phone: orderData.phone } } : {}),
        },
        billingInfo: {
          address: {
            addressLine: orderData.address1,
            city: orderData.city,
            subdivision: orderData.province,
            postalCode: orderData.zip,
            country: orderData.country,
          },
          ...(orderData.phone ? { contactDetails: { phone: orderData.phone } } : {}),
        },
        channelInfo: { type: "OTHER" },
        priceSummary: {
          subtotal: { amount: total, currency: "USD" },
          shipping: { amount: "0.00", currency: "USD" },
          tax: { amount: "0.00", currency: "USD" },
          discount: { amount: "0.00", currency: "USD" },
          total: { amount: total, currency: "USD" },
        },
        currency: "USD",
        currencyConversionDetails: {
          originalCurrency: "USD",
          conversionRate: "1",
        },
      },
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
  amount: number,
): Promise<{ success: boolean; error?: string }> {
  const { ok, status } = await wixFetch(
    store,
    `/ecom/v1/payments/orders/${orderId}/add-payment`,
    {
    method: "POST",
      body: JSON.stringify({
        payments: [
          {
            amount: { amount: amount.toFixed(2), currency: "USD" },
            refundDisabled: false,
            regularPaymentDetails: {
              offlinePayment: true,
              status: "APPROVED",
              paymentMethod: "Cash on Delivery",
            },
          },
        ],
      }),
    },
  );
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

export async function sendWixReceiptEmail(
  store: Store,
  data: {
    recipientEmail: string;
    customerName: string;
    orderId: string;
    productName: string;
    price: number;
    quantity: number;
    supportPhone?: string | null;
    brandName?: string | null;
  },
): Promise<{ success: boolean; transmissionId?: string; error?: string }> {
  const fingerprint = stableFingerprint(data.orderId);
  const palette = ["#0f766e", "#1d4ed8", "#7c3aed", "#b45309"][fingerprint.charCodeAt(0) % 4];
  const brandName = escapeHtml(data.brandName?.trim() || "Wix Order Desk");
  const supportPhone = data.supportPhone?.trim()
    ? escapeHtml(data.supportPhone.trim())
    : "your store support team";
  const firstName = escapeHtml(data.customerName || "Customer");
  const total = (data.price * data.quantity).toFixed(2);
  const subject = `${data.brandName?.trim() || "Order"} · Confirmation ${fingerprint}`;
  const html = `
    <html><body style="margin:0;background:#f4f7fb;font-family:Arial,Helvetica,sans-serif;color:#172033">
      <div style="display:none;max-height:0;overflow:hidden;opacity:0">
        Confirmation ${fingerprint} for your paid Wix order ${escapeHtml(data.orderId)}.
      </div>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f7fb;padding:28px 12px">
        <tr><td align="center">
          <table role="presentation" width="620" cellpadding="0" cellspacing="0" style="max-width:620px;background:#ffffff;border:1px solid #e5e7eb;border-radius:16px;overflow:hidden">
            <tr><td style="background:${palette};padding:28px 32px;color:#fff">
              <div style="font-size:13px;letter-spacing:1.4px;text-transform:uppercase;opacity:.85">${brandName} · Wix</div>
              <div style="font-size:28px;font-weight:700;margin-top:10px">Payment received</div>
              <div style="font-size:14px;margin-top:7px;opacity:.9">Order confirmation · ${fingerprint}</div>
            </td></tr>
            <tr><td style="padding:30px 32px">
              <p style="font-size:17px;margin:0 0 12px">Hi ${firstName},</p>
              <p style="font-size:15px;line-height:1.6;color:#526072;margin:0 0 24px">
                Thanks for your order. Your payment has been recorded successfully and your order is now confirmed.
              </p>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e5e7eb;border-radius:10px">
                <tr><td style="padding:14px 16px;color:#667085;font-size:13px">ORDER REFERENCE</td><td align="right" style="padding:14px 16px;font-family:monospace;font-size:13px">${escapeHtml(data.orderId)}</td></tr>
                <tr><td style="padding:14px 16px;color:#667085;font-size:13px;border-top:1px solid #e5e7eb">ITEM</td><td align="right" style="padding:14px 16px;font-size:14px;border-top:1px solid #e5e7eb">${escapeHtml(data.productName)}</td></tr>
                <tr><td style="padding:14px 16px;color:#667085;font-size:13px;border-top:1px solid #e5e7eb">QUANTITY</td><td align="right" style="padding:14px 16px;font-size:14px;border-top:1px solid #e5e7eb">${data.quantity}</td></tr>
                <tr><td style="padding:16px;color:#172033;font-weight:700;border-top:1px solid #e5e7eb">TOTAL PAID</td><td align="right" style="padding:16px;color:${palette};font-size:20px;font-weight:700;border-top:1px solid #e5e7eb">$${total} USD</td></tr>
              </table>
              <p style="font-size:13px;line-height:1.6;color:#667085;margin:24px 0 0">
                Need help with this order or want to request a cancellation? Contact store support at <strong>${supportPhone}</strong>.
              </p>
            </td></tr>
            <tr><td style="background:#f8fafc;padding:18px 32px;color:#667085;font-size:12px;line-height:1.5">
              This is a transactional receipt for a Wix order. Please keep your order reference for support.
              <br><strong>${brandName}</strong> · Powered by Wix
            </td></tr>
          </table>
        </td></tr>
      </table>
      </body>
    </html>
  `;
  const { ok, status, data: response } = await wixFetch(
    store,
    "/email-transmissions/v1/email-transmissions/send",
    {
      method: "POST",
      body: JSON.stringify({
        emailTransmission: {
          emailSubject: subject,
          emailHtmlContent: html,
          toRecipients: [{ emailAddress: data.recipientEmail }],
          type: "TRANSACTIONAL",
        },
        idempotencyKey: data.orderId,
      }),
    },
  );
  if (!ok) {
    if (status === 401 || status === 403) return { success: false, error: "AUTH_FAIL" };
    return { success: false, error: `HTTP ${status}` };
  }
  const transmission = (response as Record<string, unknown>)?.emailTransmission as
    | Record<string, unknown>
    | undefined;
  return {
    success: true,
    transmissionId: (transmission?.id as string | undefined) ??
      ((response as Record<string, unknown>)?.id as string | undefined),
  };
}

function stableFingerprint(value: string): string {
  let hash = 2166136261;
  for (const char of value) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return Math.abs(hash).toString(36).toUpperCase().padStart(7, "0").slice(0, 7);
}

export async function sendWixPromotionalEmail(
  store: Store,
  data: {
    recipientEmail: string;
    subject: string;
    htmlContent: string;
    idempotencyKey: string;
  },
): Promise<{ success: boolean; transmissionId?: string; error?: string }> {
  const { ok, status, data: response } = await wixFetch(
    store,
    "/email-transmissions/v1/email-transmissions/send",
    {
      method: "POST",
      body: JSON.stringify({
        emailTransmission: {
          emailSubject: data.subject,
          emailHtmlContent: `${data.htmlContent}<p style="font-size:12px;color:#6b7280">{{unsubscribe_url}}</p>`,
          toRecipients: [{ emailAddress: data.recipientEmail }],
          type: "MARKETING",
          marketingOptions: {
            unsubscribeUrlPlaceholder: "{{unsubscribe_url}}",
          },
        },
        idempotencyKey: data.idempotencyKey,
      }),
    },
  );
  if (!ok) {
    if (status === 401 || status === 403) return { success: false, error: "AUTH_FAIL" };
    return { success: false, error: `HTTP ${status}` };
  }
  const transmission = (response as Record<string, unknown>)?.emailTransmission as
    | Record<string, unknown>
    | undefined;
  return {
    success: true,
    transmissionId: (transmission?.id as string | undefined) ??
      ((response as Record<string, unknown>)?.id as string | undefined),
  };
}

export async function sendWixPromotionalRecipient(
  store: Store,
  data: {
    recipientEmail: string;
    recipientName?: string;
    subject: string;
    htmlContent: string;
    idempotencyKey: string;
  },
): Promise<{ success: boolean; transmissionId?: string; error?: string }> {
  const name = escapeHtml(data.recipientName?.trim() || "there");
  return sendWixPromotionalEmail(store, {
    recipientEmail: data.recipientEmail,
    subject: data.subject,
    htmlContent: data.htmlContent.replaceAll("{{recipientName}}", name),
    idempotencyKey: data.idempotencyKey,
  });
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
