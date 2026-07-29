---
name: CSV upload validation
description: Bulk order CSV upload requirements and error handling.
---

Order CSV imports require consistent row lengths matching the header. The uploader strips a UTF-8 BOM and surfaces the server's actual parser error instead of a generic failure message. Sample CSV assets must be checked row-by-row before delivery.

**Why:** A malformed sample file with truncated rows caused a valid upload flow to appear broken; generic UI errors made the cause difficult to identify.

**How to apply:** Validate generated/imported CSVs with the same parser before sharing them, preserve quoted commas in addresses, and show actionable parse errors to users.