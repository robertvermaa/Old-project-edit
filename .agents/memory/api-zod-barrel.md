---
name: api-zod barrel collision after codegen
description: lib/api-zod/src/index.ts must only export from ./generated/api; exporting from both ./generated/api and ./generated/types causes TS2308 duplicate member errors.
---

Orval writes both `lib/api-zod/src/generated/api.ts` (Zod schemas) and `lib/api-zod/src/generated/types/` (TypeScript interfaces). The request body types appear in both. If `index.ts` re-exports both:
```ts
export * from "./generated/api";
export * from "./generated/types"; // ← causes TS2308
```
TypeScript fails with:
> error TS2308: Module "./generated/api" has already exported a member named 'CreateJobBody'

**Why:** Orval re-generates `index.ts` and resets it to export both. The codegen step in `api-spec` also runs `typecheck:libs`, so this immediately surfaces.

**How to apply:** After every codegen run, ensure `lib/api-zod/src/index.ts` contains ONLY:
```ts
export * from "./generated/api";
```
Do not re-export from `./generated/types`.
