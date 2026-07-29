---
name: Wix promotional campaigns
description: Safe CSV-driven Wix marketing campaign rules and recipient/store routing.
---

Promotional campaigns must use Wix Email Transmissions with `MARKETING`, explicit consent confirmation, unsubscribe handling, deduped valid CSV emails, and deterministic per-recipient idempotency. Route a user's recipients only through assigned active stores; admins may use active stores. Keep promotional messages separate from transactional order receipts and never invent order, invoice, payment, or price data for marketing.

**Why:** The product request combined CSV marketing with fake invoice-like order data; separating the two avoids misleading receipts and duplicate/spam sends while preserving a useful testing campaign.

**How to apply:** Personalize with non-transactional fields such as recipient name, validate the email column, enforce Wix's documented 100-recipient request ceiling, and report accepted/failed results.