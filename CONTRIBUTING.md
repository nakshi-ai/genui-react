# Contributing to `@nakshi/genui-react`

Apache-2.0.

```bash
bun test
bun run typecheck
```

Do not import application packages into this library. The core has no runtime dependencies: a schema is anything with zod's `safeParse` shape.
