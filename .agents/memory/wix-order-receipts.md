---
name: Wix order receipts
description: Bulk paid-order receipt design, uniqueness, and support contact behavior.
---

Bulk order receipts stay transactional and are sent only after Wix order creation plus Add Payments approval. Each receipt uses the Wix Email Transmissions API with an order-derived idempotency key and unique order fingerprint, a professional responsive HTML layout, a varied accent, the configured brand name, and a manually configured support phone. Default branding is “Wix Order Desk” with “Powered by Wix”.

**Why:** Large transactional sends need duplicate suppression and recognizably distinct, useful receipts without pretending that changing HTML alone guarantees inbox delivery or defeats spam filters.

**How to apply:** Keep one receipt per paid order, never retry with a different idempotency key, sanitize all customer/store values before HTML interpolation, and show the customer’s order support number on every receipt.