import nodemailer from "nodemailer";
import { db, emailSettingsTable, emailTemplatesTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import { logger } from "./logger";

export interface ReceiptData {
  customerName: string;
  customerEmail: string;
  orderId: string;
  productName: string;
  price: number;
  quantity: number;
  address: string;
  userId: number;
}

function interpolate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => vars[key] ?? `{{${key}}}`);
}

export async function sendOrderReceipt(data: ReceiptData): Promise<void> {
  try {
    const [settings] = await db.select().from(emailSettingsTable).limit(1);
    if (!settings?.receiptEnabled || !settings.smtpHost || !settings.smtpUser || !settings.smtpPass) {
      return; // Email not configured or disabled
    }

    // Find a default template for this user, then fall back to any default
    const templates = await db
      .select()
      .from(emailTemplatesTable)
      .where(
        sql`(user_id = ${data.userId} and is_default = 1) or is_default = 1`
      )
      .limit(1);

    const template = templates[0];
    if (!template) {
      logger.warn({ userId: data.userId }, "No email template found for receipt");
      return;
    }

    const vars: Record<string, string> = {
      customerName: data.customerName,
      customerEmail: data.customerEmail,
      orderId: data.orderId,
      productName: data.productName,
      price: data.price.toFixed(2),
      quantity: String(data.quantity),
      address: data.address,
    };

    const subject = interpolate(template.subject, vars);
    const html = interpolate(template.body, vars);

    const transporter = nodemailer.createTransport({
      host: settings.smtpHost,
      port: settings.smtpPort ?? 587,
      secure: settings.smtpSecure === 1,
      auth: {
        user: settings.smtpUser,
        pass: settings.smtpPass,
      },
    });

    await transporter.sendMail({
      from: settings.smtpFrom ?? settings.smtpUser,
      to: data.customerEmail,
      subject,
      html,
    });

    logger.info({ orderId: data.orderId, email: data.customerEmail }, "Receipt email sent");
  } catch (err) {
    logger.error({ err, orderId: data.orderId }, "Failed to send receipt email");
  }
}
