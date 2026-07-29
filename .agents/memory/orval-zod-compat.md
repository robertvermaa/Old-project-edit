---
name: Orval zod v4 compatibility
description: Orval v8.23+ generates zod v4 API (zod.int(), etc.); workspace packages that use the generated schemas must have zod ^4.0.0 installed, not v3.
---

Orval v8.23+ generates Zod v4-style schemas using `zod.int()` (a top-level method that doesn't exist in Zod v3). If the workspace has `zod@3.x` installed in the consuming package, TypeScript throws:
> error TS2339: Property 'int' does not exist on type 'typeof import(".../zod/index")'

**Why:** The pnpm-workspace.yaml catalog pins `zod: ^4.0.0` but lock files can freeze an older v3 resolution.

**How to apply:** When codegen fails with `zod.int()` errors, run:
```
pnpm add zod@^4.0.0 --filter @workspace/api-zod --filter @workspace/api-client-react --filter @workspace/db
```
Then re-run codegen. Also ensure `lib/api-zod/tsconfig.json` includes `"lib": ["ES2022", "DOM"]` so `File` and `Blob` types resolve.
