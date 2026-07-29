---
name: Custom fetch exports
description: lib/api-client-react/src/custom-fetch.ts must export setBaseUrl, setAuthTokenGetter, and AuthTokenGetter type, or the package's index.ts re-export breaks at runtime.
---

The `lib/api-client-react/src/index.ts` barrel re-exports:
```ts
export { setBaseUrl, setAuthTokenGetter } from "./custom-fetch";
export type { AuthTokenGetter } from "./custom-fetch";
```

If `custom-fetch.ts` doesn't actually define and export these, Vite throws a runtime error:
> "The requested module '...custom-fetch.ts' does not provide an export named 'setBaseUrl'"

**Why:** The design subagent wires `setBaseUrl` / `setAuthTokenGetter` for API configuration. The index barrel unconditionally re-exports them regardless of whether they're used in the app.

**How to apply:** Any time custom-fetch.ts is written or edited, ensure it exports all three: `setBaseUrl(url: string)`, `setAuthTokenGetter(getter: AuthTokenGetter)`, and `type AuthTokenGetter = () => string | null | undefined`.
