---
name: Wix transactional receipts
description: Wix-native server-side receipt sending through Email Transmissions after payment.
---

Use Wix Email Transmissions for guaranteed server-side transactional receipts: POST `/email-transmissions/v1/email-transmissions/send` with `emailTransmission.emailHtmlContent`, `toRecipients: [{ emailAddress }]`, and `type: TRANSACTIONAL`. It returns an asynchronously accepted transmission; use its ID for tracking. No CRM contact ID or SMTP is required. Required scope is Manage Email Marketing (`SCOPE.DC-PROMOTE.EMAIL-MARKETING`).

**Why:** Add Payments only records payment and does not guarantee a buyer email; the Email Transmissions API accepted the receipt in live verification.

**How to apply:** Send the receipt only after order creation and Add Payments succeed. Treat `ACCEPTED` as queued, not delivered; delivery tracking requires Wix transmission status/webhooks.