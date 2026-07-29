import { logger } from "./logger";
import { sendWixReceiptEmail } from "./wix";
import type { Store } from "@workspace/db";

export interface ReceiptData {
  customerName: string;
  customerEmail: string;
  orderId: string;
  productName: string;
  price: number;
  quantity: number;
  address: string;
  userId: number;
  supportPhone?: string | null;
  brandName?: string | null;
}

export async function sendOrderReceipt(data: ReceiptData & { store: Store }): Promise<boolean> {
  try {
    const result = await sendWixReceiptEmail(data.store, {
      recipientEmail: data.customerEmail,
      customerName: data.customerName,
      orderId: data.orderId,
      productName: data.productName,
      price: data.price,
      quantity: data.quantity,
      supportPhone: data.supportPhone,
      brandName: data.brandName,
    });
    if (!result.success) {
      logger.error({ orderId: data.orderId, error: result.error }, "Wix receipt transmission failed");
      return false;
    }
    logger.info({ orderId: data.orderId, transmissionId: result.transmissionId }, "Wix receipt accepted");
    return true;
  } catch (err) {
    logger.error({ err, orderId: data.orderId }, "Failed to send receipt email");
    return false;
  }
}
