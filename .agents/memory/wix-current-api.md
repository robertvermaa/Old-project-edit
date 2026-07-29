---
name: Wix current catalog and order APIs
description: Current Wix OAuth order automation endpoints and payload constraints learned during live verification.
---

Use Wix's current REST surfaces for order automation: Stores Catalog V3 under `/stores/v3/products` and eCommerce Orders under `/ecom/v1/orders`; `/api/v1/products`, `/api/v1/orders`, and `/api/v1/shipping-zones` are legacy/unsupported. Site-level requests use Bearer OAuth plus `wix-site-id`. Delivery Profiles replace shipping zones. Wix product physical price-per-unit fields require a supported non-zero numeric measurement enum and positive quantity, while eCommerce order line items require catalogReference, itemType object, pricing, and taxInfo/taxDetails. COD should use offline payment semantics and remain unpaid.

**Why:** Live Wix responses returned 404 for the legacy routes and successive 400 validation errors until current endpoints and exact schema requirements were applied.

**How to apply:** When adding Wix order/product automation, consult current Wix REST schemas first and log only sanitized status/validation metadata; never expose tokens or full request bodies.