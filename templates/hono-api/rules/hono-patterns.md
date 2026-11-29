---
paths:
  - "apps/api/**/*.ts"
---

# Hono Patterns

## Where things live

Clean-architecture DDD split. Each layer depends only on inner layers.

```
apps/api/src/
├── domain/               # pure types, no I/O
│   ├── models/           # Data.Class + Option — pure interface, no row/DTO knowledge
│   └── repositories/     # repository interfaces (types)
├── application/
│   └── use-case/         # orchestration, takes repo by parameter
├── infrastructure/
│   └── db/               # schema, drizzle client, repository impls
└── presentation/
    ├── app.ts            # Hono app composition — applies middleware, mounts routers
    ├── middleware/       # cross-cutting wiring — repositories.ts injects repos onto context.var
    ├── routes/           # one file per resource — <resource>-routes.ts
    └── dto/              # one file per resource — <resource>-dto.ts (types + to/from helpers)
```

- `domain/` must not import from `infrastructure/`, `application/`, or `hono`.
- `application/` must not import from `infrastructure/` or `hono`.
- Only `presentation/` and `infrastructure/` know about Drizzle / D1 / Hono.

## Without a database (`db: none`)

The layer split is unchanged; the repository pieces are absent.

- No `domain/repositories/`, no `infrastructure/db/`, no `presentation/middleware/repositories.ts`, no `presentation/dto/` unless a route needs wire types.
- Use cases take whatever they need as parameters: a clock, an HTTP client, a function. `getStatus(startedAt, now)` takes both dates, so the test needs no fake.
- `presentation/middleware/start-time.ts` takes the start time from the first request and puts it on `context.var.startedAt`.

## Bun runtime

- `src/main.ts` calls `Bun.serve` and passes `readBindings(process.env)` as the second argument of `app.fetch`, so `context.env` holds the same `Bindings` shape that Workers fills from `wrangler.jsonc`. Add every new variable to `Bindings` and to `readBindings`.
- Tests import from `vitest` and run under `bun test`, which maps that import to its own runner.
- `src/main.ts` handles `SIGTERM` with `await server.stop()` and then exits. A container's PID 1 ignores a signal that has no handler. Close any resource you add, such as a connection pool, after `server.stop()` resolves.
- `AppType` and `createApiClient` come from the same files in both runtimes, so a web app imports `@<project>/api/client` unchanged.

## Domain models

- Live in `apps/api/src/domain/models/`. Use `Data.Class` + `Option` per `models.md`.
- **Pure** — no row shape, no DTO type, no converters. The model file imports nothing from `infrastructure/` or `presentation/`.
- Nullable DB columns become `Option.Option<T>` in the model; consumers never see `null` in domain code.
- `Date` columns stay as `Date` in the model — Drizzle already parses them via the timestamp mode.
- **Row → domain** conversion is the repository's job (see below). **Domain → DTO** is presentation's (see `presentation/dto/`).

## Database handle

- Built **once per request** in `infrastructure/db/database.ts`. Repositories take this handle as input — they never construct their own client.
- Why: a single Hono request can touch multiple repositories. Each repo creating its own node-postgres / Neon / drizzle client per request burns connections and wastes setup work. One shared `Database` per request fixes that.

  ```typescript
  // infrastructure/db/database.ts (supabase variant: Hyperdrive + node-postgres)
  import { type NodePgDatabase, drizzle } from "drizzle-orm/node-postgres"
  import { Pool } from "pg"
  import type { Bindings } from "../env"

  export type Database = NodePgDatabase

  export const makeDatabase = (env: Bindings): Database => {
    const pool = new Pool({ connectionString: env.HYPERDRIVE.connectionString, max: 5 })

    pool.on("error", (error) => console.error("[database] idle connection failed", error))

    return drizzle(pool)
  }
  ```

- Use node-postgres (`pg`) with Hyperdrive. Cloudflare recommends `pg`, and Cloudflare's Drizzle guide calls Drizzle over Postgres.js unsupported through Hyperdrive.
- Never create a pool or a client at module scope. Workers refuses to reuse a socket across requests.
- The `Bindings` type lives in `infrastructure/env.ts`. Each db variant adds its own keys in `infrastructure/env-db.ts` (`{ DB: D1Database }`, `{ DATABASE_URL: string }` or `{ HYPERDRIVE: Hyperdrive }`).
- The `repositoriesMiddleware` (in `presentation/middleware/repositories.ts`) calls `makeDatabase(context.env)` once per request, then instantiates every repo against the result.

## Repositories

- Interface (type, not class) lives in `domain/repositories/<resource>-repository.ts`.
- Implementation lives in `infrastructure/db/<resource>-repository.ts`.
- **Take `Database` as input — never build one.** Functional factory, no classes / `this` / `new`. Methods return `Promise<Option.Option<T>>` for "may not exist", `Promise<T>` for guaranteed results, `Promise<void>` for commands.
- **Row → domain conversion is private to the repo.** Use Drizzle's `$inferSelect` for the row type — schema is the single source of truth.

  ```typescript
  import type { Database } from "./database";
  import { snippetsTable } from "./schema";

  type SnippetRow = typeof snippetsTable.$inferSelect;

  const fromRow = (row: SnippetRow): Snippet =>
    new Snippet({
      id: row.id,
      code: row.code,
      expiresAt: Option.fromNullishOr(row.expiresAt),
      // ...
    });

  export const makeSnippetRepository = (db: Database): SnippetRepository => ({
    findByCode: async (code) => {
      const row = await db.select()...;
      return row ? Option.some(fromRow(row)) : Option.none();
    },
    // ...
  });
  ```

- Never leak Drizzle types out of the repository. Domain layer must not know the table exists.

## Use cases

- Live in `application/use-case/<verb>-<resource>.ts`. One use case per file.
- Take the repository (or repositories) as the first parameter. Pure function shape:

  ```typescript
  export async function getSnippet(
    repo: SnippetRepository,
    code: string,
  ): Promise<Option.Option<Snippet>> { /* ... */ }
  ```

- No Hono imports. No request/response types. Input is a plain object; output is a domain value.
- Business rules live here (e.g. "return none if expired"), not in routes or repositories.

## Routes (presentation)

- One router file per resource: `presentation/routes/<resource>-routes.ts`. Each exports a Hono router (e.g. `postRoutes`).
- `presentation/app.ts` composes them: `new Hono<{ Bindings; Variables }>().use("*", repositoriesMiddleware).route("/", postRoutes).route("/", commentRoutes)`. Chain calls so Hono RPC types flow through.
- Handlers are thin: parse input → call use case with `context.var.<resource>Repository` → convert domain → JSON. **Routes never call `makePostRepository` directly** — that's the middleware's job. No inline DTO massaging either; defer to helpers in `presentation/dto/`.
- Use full parameter names (`context`, not `c`). Avoid abbreviations even when the framework convention is shorter.
- Convert `Option` → JSON null at the edge using `Option.match` / `toPostDto`. Never return a raw domain value with `Option` fields to the wire.

  ```typescript
  postRoutes.get("/snippets/:code", async (context) => {
    const maybe = await getSnippet(
      context.var.snippetRepository,
      context.req.param("code"),
    );
    return Option.match(maybe, {
      onNone: () => context.json({ error: "Not found or expired" }, 404),
      onSome: (snippet) => context.json(toSnippetDto(snippet)),
    });
  });
  ```

- Export a typed app handle for Hono RPC:

  ```typescript
  // apps/api/src/app.ts
  import { app } from "./presentation/app";
  export type AppType = typeof app;
  export default app;
  ```

## Middleware (presentation)

- Per-request wiring lives in `presentation/middleware/`. The standing piece is `repositories.ts`, which builds repository instances from `context.env` and exposes them via `context.var`.
- Workers isolates are stateless, so repos must be built per request — middleware is the right hook for that.
- Each new resource adds one line to the middleware (`context.set("postRepository", makePostRepository(context.env))`) and an entry in `RepositoryVariables`.
- Routes type their Hono generic with `{ Bindings; Variables: RepositoryVariables }` so `context.var.postRepository` is typed.

## DTOs (presentation)

- One file per resource: `presentation/dto/<resource>-dto.ts`.
- Owns the wire-shape types (`PostDto`, `CreatePostDto`, `UpdatePostDto`) and the conversion helpers:
  - `toPostDto(post: Post): PostDto` — domain → wire (Option/Date → null/string).
  - `fromCreatePostDto(dto: CreatePostDto): CreatePostInput` — wire → use case input.
  - `fromUpdatePostDto(dto: UpdatePostDto): PostPatch`.
- For the OpenAPI variant, DTOs are Zod schemas (`PostDtoSchema`, etc.) and types are `z.infer<typeof Schema>`.
- Routes never construct `Option`/`Date` from request bodies inline — always go through a `from*Dto` helper.

## Frontend consumption (Hono RPC)

- When a `web/` app lives in the same repo, prefer Hono's typed client over a generated OpenAPI client. Types flow directly from the server file, with no codegen step.

  ```typescript
  // apps/web/src/api.ts
  import { createApiClient } from "@<project>/api/client"
  export const api = createApiClient(import.meta.env.VITE_API_URL)
  ```

- If the API grows beyond a single repo consumer, promote the domain to `packages/domain` with Effect Schema. Don't preemptively extract.

## Drizzle schema

- Schema lives in `infrastructure/db/schema.ts`. Single source of truth for tables.
- Use `sqlite-core` for D1 and `pg-core` for Neon and Supabase.
- Declare timestamps so Drizzle parses them to `Date`: `integer("created_at", { mode: "timestamp" })` on D1, `timestamp("created_at", { withTimezone: true })` on Postgres.
- Migrations output to `drizzle/migrations/` via `drizzle.config.ts`.

## Workers specifics

- `wrangler.jsonc` declares D1 bindings; keep them named `DB` to match the `Bindings` type.
- No long-lived connections and no state that must outlive a request.
- The clock reads the Unix epoch while modules load. Never call `new Date()` or `Date.now()` at module scope.
- A `compatibility_date` of `2026-08-04` or later turns Node.js compatibility on. Do not add the `nodejs_compat` flag.
- Apply D1 migrations with `pnpm db:migrate:local` and `pnpm db:migrate:remote`.
