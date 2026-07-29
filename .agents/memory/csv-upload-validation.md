---
name: CSV upload validation
description: Bulk order CSV upload requirements and error handling.
---

Order CSV imports accept UTF-8 BOM files and relaxed row lengths/quotes so common Excel or manually edited CSVs do not fail on a missing trailing field or unquoted comma. The uploader surfaces the server's actual parser error instead of a generic failure message. Sample CSV assets must still be checked row-by-row before delivery.

**Why:** A malformed sample file with truncated rows caused a valid upload flow to appear broken; manually edited customer CSVs can also have inconsistent field counts. Generic UI errors made the cause difficult to identify.

**How to apply:** Use the same relaxed parser for preview, job creation, and worker execution, validate generated/imported CSVs before sharing them, preserve quoted commas in addresses when possible, and show actionable parse errors to users.