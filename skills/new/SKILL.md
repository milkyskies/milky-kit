---
name: new
description: Scaffold a new project from a milky-kit template. Use when the user wants to start a new project with milky-kit conventions — Effect API, Hono API, Rust/Axum API, React SPA, or Bun scripts. Asks for template, composable modules, variants, project name, and optional project-specific rules.
---

# Scaffold a new milky-kit project

Use this skill to bootstrap a new project from one of the templates in `~/.claude/kit/templates/` (the milky-kit checkout, symlinked at `~/.claude/kit`). The project ends up with a working scaffold, a `.claude/rules/` directory of kit-pointed symlinks, a thin `CLAUDE.md`, and a `.milky-kit-version` recording the kit SHA it was generated from.

## When to invoke

User says any of: "scaffold a new project", "set up an Effect API", "new milky-kit project", "create a Hono backend", "/milky-kit:new". If unsure, ask: "are you starting from scratch (use `new`) or applying the kit to an existing repo (use `retrofit`)?"

## Inputs to gather (use AskUserQuestion, not free-form chat)

1. **Template** — which paradigm? Options pulled from `~/.claude/kit/templates/`:
   - `effect-api` — TS + Effect 4 (`effect/http-api`, `effect/ai`) + Postgres (`@effect/sql-pg`) + Drizzle + MCP
   - `hono-api` — TS + Hono + Drizzle + Effect-flavored
   - `react-spa` — TS + React + TanStack + Vite
   - `axum-api` — Rust + Axum + SeaORM + Postgres
   - `bun-scripts` — Bun + TS scripts

2. **Composable modules** (multi-select): `issues`, `security`, `ci`, `release-please`, `postgres`, `sqlite`, `pnpm` or `bun`. Default selections per template (`security` and `release-please` are always default — supply-chain workflows + dependabot + tagged releases):
   - `effect-api` / `hono-api`: `issues`, `security`, `release-please`, `ci`, `pnpm`, `postgres` (drop `postgres` for `hono-api` with `db` = `d1` or `none`)
   - `react-spa`: `issues`, `security`, `release-please`, `ci`, `pnpm`
   - `axum-api`: `issues`, `security`, `release-please`, `ci`, `postgres`
   - `bun-scripts`: `issues`, `security`, `release-please`, `bun`

3. **Variants** (only when the chosen template has them). Read `~/.claude/kit/templates/<template>/variants/` to discover axes. Examples:
   - `hono-api`: `runtime` (workers/bun), `db` (d1/neon/supabase/none), `api_style` (rpc/openapi), `auth` (firebase/none). Offer only valid combinations: `runtime` = `bun` needs `db` = `none` and `auth` = `none`; `db` = `none` needs `api_style` = `rpc`. The template's README lists them.
   - `react-spa`: `mobile` (none/tauri/capacitor), `ui` (none/shadcn/heroui/base-ui), `auth` (firebase/none)
   - `release-please`: `publish` (`none` / `npm`). Default `none` — tag-only releases. Pick `npm` only when the project will publish to npm; that variant requires the Trusted Publisher setup step in the post-scaffold instructions.

4. **Project name** — kebab-case, used for directory + workspace name + `{{app_name}}` substitution.

5. **Project-specific rules (tsuika)** — free text, optional. Appended under `## Project-specific` in CLAUDE.md. The kit's rules load from `.claude/rules/` symlinks automatically; this section is the only place the project owns rule content.

## Steps to execute

1. **Confirm target directory.** Default: `./<project-name>` from current working directory. Ask if a different parent is preferred.

2. **Create the directory and `cd` into it.**

3. **Copy the template's scaffold tree.** Walk `~/.claude/kit/templates/<template>/scaffold/` recursively, copying every file. Substitute **all** placeholders in both paths and file contents:
   - `{{app_name}}` — the conventional name for each app (`api`, `client`, etc. — read the template's README; for multi-app projects the skill renders once per app).
   - `{{project_name}}` — the project's slug (kebab-case version of the directory name).
   - `{{worktree_dir}}` — `<project_name>-worktrees` by default. Used in worktree mise tasks.
   - Any template-specific placeholders the template's README documents.

   The substitution applies to **every** file under `scaffold/`, including `files/mise-tasks/**` scripts that ship with `{{project_name}}` and `{{worktree_dir}}` embedded.

   **Underscore-prefixed config files** ship in the scaffold as `_<name>` and must be renamed to `<name>` on copy. Today that covers `_biome.json` → `biome.json` (the underscore prefix prevents the kit's own biome CI from treating each scaffold's config as a nested root, per the vite/astro `_gitignore` pattern). When copying any file whose basename starts with `_`, strip the leading underscore at the destination.

4. **Apply variant overlays.** For each chosen variant, copy `~/.claude/kit/templates/<template>/variants/<axis>/<choice>/` over the base scaffold (overlay, not merge). JSON files (`package.json`, `tsconfig.json`) and JSONC files (`wrangler.jsonc`) merge by key when both exist, and an array in the overlay replaces the base array (in a JSONC file keep the comments of whichever file contributes each key); everything else overwrites the base. Apply the axes in the order the template's `module.toml` documents (`hono-api`: `runtime`, `api_style`, `auth`, `db`), because a later overlay overwrites an earlier one. After copying a choice, delete every path listed under `[variants.<axis>.<choice>] remove` in `module.toml` (after placeholder substitution; a directory is deleted recursively). Today only `hono-api`'s `db = "none"` has a `remove` list.

5. **Apply composable module scaffolds.** For each chosen module in `~/.claude/kit/modules/<name>/scaffold/`, copy files into the project root (or wherever the module's `module.toml` says). Same merge rules: JSON merge, others overwrite. `osv-scanner.toml` is the exception: keep the template's `[[IgnoredVulns]]` tables and append them to the `security` module's file.

   Copy each `[[files]]` entry (`src` under `files/`, to `dest`) from the template's and every chosen module's `module.toml`. A template's task wins: skip a module's entry when the template's `module.toml` declares the same `dest` (`axum-api` keeps its cargo `db:migrate` over the `postgres` module's).

5a. **Prune `dependabot.yml` ecosystem blocks** based on what the project actually uses. The security module's `.github/dependabot.yml` ships `github-actions`, `npm`, `bun`, and `cargo` blocks; strip the ones that don't apply:
   - No `package.json` anywhere in the scaffolded project (Rust-only `axum-api` without a web app) → remove the `npm` and `bun` blocks.
   - The project uses `bun` → remove the `npm` block. The project uses `pnpm` → remove the `bun` block.
   - No `Cargo.toml` anywhere → remove the `cargo` block.
   - `github-actions` block always stays.

   For monorepo projects, leave the `directories` globs (`/apps/*`, `/packages/*`, `/crates/*`) as-is — they're harmless if the directory doesn't exist (Dependabot just skips empty matches).

6. **Write `CLAUDE.md`.** Copy `~/.claude/kit/templates/<template>/CLAUDE.md` into the project. It has the project description and `## Project-specific` section. Rules load from `.claude/rules/` (next step) automatically. Append the user's tsuika text from step 5 under `## Project-specific`.

7. **Create `.claude/rules/` and symlink the chosen rules in.** Claude Code auto-loads every `.md` (and `.md` symlink) under `.claude/rules/`. For each rule the template + chosen modules need:

   ```bash
   mkdir -p .claude/rules
   ln -s ~/.claude/kit/templates/<template>/rules/<rule>.md .claude/rules/<rule>.md
   ln -s ~/.claude/kit/modules/<module>/rules/<rule>.md .claude/rules/<rule>.md
   ```

   Always-on rules (every template gets these):
   - `~/.claude/kit/modules/core/rules/{general,comments,config-and-env,workflow,workflow-main,workflow-branch,workflow-worktrees,worktrees,testing,talking-about-design,design-docs,cards,working-habits}.md`

   Leave out a rule whose frontmatter names modes (`modes: [worktrees]`) that do not include the mode written in step 10a; it still goes in `.claude/rules.manifest`, and `mise run rules:link` links it when the mode changes.

   Template-specific rules (read the template's `rules/` directory).

   **Effect-stack composition** — the `effect-api` template no longer ships its own `rules/effect.md`. Instead, when this template is chosen, symlink **all four** of:
   - `~/.claude/kit/modules/effect/rules/effect.md` (paradigm + clean architecture; required)
   - `~/.claude/kit/modules/effect-http/rules/effect-http.md` (HTTP adapter)
   - `~/.claude/kit/modules/effect-mcp/rules/effect-mcp.md` (MCP adapter)
   - `~/.claude/kit/modules/effect-sql/rules/effect-sql.md` (SQL infrastructure)

   For a non-API Effect project (e.g. Matrix bot, MCP-only server, worker), the user picks `effect` plus only the adapter modules that actually apply. The retrofit skill exposes these as independent selections.

   Composable-module rules (per the user's selections in step 2): `issues/rules/issues.md`, `ci/rules/ci.md`, `security/rules/security.md`, `release-please/rules/release-please.md`, `pnpm/rules/pnpm-security.md`, `bun/rules/bun.md`, `postgres/rules/postgres.md`, etc.

   The symlinks point through `~/.claude/kit/` (absolute), so they survive the user moving project directories but require `~/.claude/kit/` to be set up on each machine (see kit README — `ln -s ~/Code/Projects/milky-kit ~/.claude/kit`).

7a. **Populate `AGENTS.md`'s `{{rule_refs}}` placeholder.** The `modules/core/files/AGENTS.md` scaffold ships with a literal `{{rule_refs}}` token under '## Rules library' that this skill must substitute with a topical Markdown list of `@.claude/rules/<rule>.md` references plus a one-line description per rule. The list reflects every rule the project just symlinked in (always-on + template + chosen modules). Example shape after substitution:

   ```md
   - `@.claude/rules/general.md` — general practices (libraries, formatting, commit conventions)
   - `@.claude/rules/comments.md` — when to write a comment (default: no)
   - `@.claude/rules/talking-about-design.md` — how to talk about design with the user
   - `@.claude/rules/design-docs.md` — how design docs are written and kept
   - `@.claude/rules/cards.md` — how an agent asks the user a decision
   - `@.claude/rules/working-habits.md` — habits learned from mistakes (check main, re-merge, stop a hunt)
   - `@.claude/rules/effect.md` — Effect-TS paradigm + universal clean architecture
   - `@.claude/rules/effect-http.md` — `effect/http-api` HttpApi adapter
   - …
   ```

   Without this substitution, OpenCode-and-similar agents loading AGENTS.md would see the literal `{{rule_refs}}` and fail to discover the project's rules.

8. **Generate `mise.toml`** at the project root (don't ship a stale shared one — emit the file based on what was chosen).

   **`[tools]` block** — only list runtimes the project actually uses:

   | Template | `[tools]` |
   |---|---|
   | effect-api | `bun = "latest"`, `node = "24"` |
   | hono-api | `node = "24"` (+ `bun = "latest"` when `runtime` = `bun`) |
   | react-spa | `node = "24"` |
   | axum-api | `rust = "latest"` (+ `node = "24"` if a co-located web app exists) |
   | bun-scripts | `bun = "latest"` |

   Pin Node to **24** specifically (LTS, bundles npm 11.5+ which OIDC trusted publishing needs). Don't write `"latest"` for node.

   **`[tasks.dev]` block** — adapt to the app count:

   - 1 app → single command: `mise run dev:<app_name>` (no tmux split).
   - 2 apps → vertical tmux split (`dev:<app1>` top, `dev:<app2>` bottom). Match the adoba pattern: pane targeting without explicit indices, accepts an optional worktree number argument. Outside tmux, fall back to running both tasks in parallel in one terminal:

     ```toml
     [tasks.dev]
     run = """
     if [ -n "${TMUX:-}" ]; then
     	tmux split-window -v "mise run dev:<app2>"
     	tmux select-pane -U
     	mise run dev:<app1>
     else
     	mise run --jobs 2 dev:<app1> ::: dev:<app2>
     fi
     """
     ```

     The `:::` separator is required. `mise run dev:<app1> dev:<app2>` passes `dev:<app2>` to the first task as an argument, so Vite starts with `dev:<app2>` as its root folder, every page returns 404, and the second app never starts.
   - 3-4 apps → 2x2 tmux grid. The non-tmux fallback chains every task with `:::` the same way.
   - 5+ apps → emit a `# TODO: customize` comment in the dev task and tell the user.
   - bun-scripts → no `dev` task at all (scripts are one-off).

   **`[tasks.check]` / `[tasks.fmt]`** — always include, both as `depends = ["check:*"]` / `depends = ["fmt:*"]` glob aggregators.

   **`[tasks."db:setup"]` / `[tasks."db:seed"]`** — include ONLY if the `postgres` module is chosen. Otherwise omit.

9. **Render worktree mise tasks conditionally** (the kit ships `modules/core/files/mise-tasks/worktree/{setup,cleanup,sync-env}` with `{{project_name}}` / `{{worktree_dir}}` placeholders + a hard-coded DB block):

   - Always substitute `{{project_name}}` and `{{worktree_dir}}`.
   - If `postgres` module was chosen → keep the `createdb`, `DATABASE_URL` patch, and `mise run db:migrate` lines.
   - If `postgres` was NOT chosen → strip those lines entirely (don't ship dead code that silently `|| true`s).
   - If `pnpm` module → keep the `pnpm install` line. If `bun` → swap to `bun install`. If neither (Rust-only) → strip the install line; cargo shares the target dir across worktrees.
   - Firebase configs (`google-services.json` / `GoogleService-Info.plist`) — only add the find pattern if a Firebase variant of `react-spa` was chosen. Default skips them.

10. **Write `.milky-kit-version`** at the project root. Contents:

   ```
   <kit SHA from `git -C ~/.claude/kit rev-parse HEAD`>
   <iso-8601 timestamp of scaffold>
   <template>
   modules: <comma-separated list>
   variants: <axis>=<choice>, <axis>=<choice>
   ```

   The `variants:` line lists every axis of the template with its chosen value, including axes left at their default (`variants: runtime=workers, db=d1, api_style=rpc, auth=none`). Omit the line for a template with no variants. `upgrade` and `retrofit` read it to compose the effective scaffold (see the upgrade skill's "Compose the effective scaffold").
10a. **Write `.milky-kit-mode`** at the project root. Default `branch` (single word, single line). The user can flip with `/milky-kit:mode main | branch | worktrees` later. Don't ask at scaffold — `branch` is the GitHub-native default (feature branch + PR to main). Switching to `main` (direct push, no PRs) or `worktrees` (multi-agent isolation) is a deliberate later choice.

11. **Initialize git.** `git init -b main`. Add a `.gitignore` if not already present (most scaffolds ship one). Make the initial commit:

   ```
   chore: initial scaffold from milky-kit <short SHA>

   Template: <template>
   Modules: <list>
   Variants: <list>
   ```

12. **Install dependencies.** If `pnpm` module chosen: `pnpm install`. If `bun`: `bun install`. If Cargo (Rust template): `cargo fetch`. Report install output.

13. **Run formatter.** Format the freshly-scaffolded code to the project's biome / cargo fmt to clean up any placeholder-substitution artifacts.

14. **Print "Manual steps you need to do" with direct links.** Every step that requires the user (web UI clicks, interactive prompts, credentials) gets its own line with **either a clickable URL or explicit click-path instructions**. Never leave the user guessing where to go. Substitute `{{owner}}`, `{{repo}}`, `{{package}}` from the project's actual values.

    Always include:

    **One-time per machine, if not already done:**
    - Symlink the kit at `~/.claude/kit`:
      ```
      ln -s ~/Code/Projects/milky-kit ~/.claude/kit
      ```
      (No link — terminal command.)

    **One-time per GitHub repo:**
    - Create the repo on GitHub. Direct link: <https://github.com/new> — or run `gh repo create <project-name> --private --source . --push` from the project directory.
    - Enable PR creation by Actions (needed for release-please): direct link <https://github.com/{{owner}}/{{repo}}/settings/actions> → scroll to **Workflow permissions** → check **Allow GitHub Actions to create and approve pull requests** → Save.

    **If issues module chosen:**
    - Once the GitHub repo exists and `gh auth status` shows a signed-in account, run `.github/scripts/setup-labels.sh` from the project directory. It creates every stage, kind, ask, priority, points and type label, and it is safe to re-run.

    **If the project will publish to npm (e.g. `@scope/pkg`):**
    - Make sure the npm scope exists. If `@scope` is not yet registered: <https://www.npmjs.com/org/create> (free plan is fine for public packages).
    - Configure Trusted Publishing (OIDC, no token needed). Direct link: <https://www.npmjs.com/package/{{package}}/access> → scroll to **Trusted Publisher** → **Add** → **GitHub Actions** → fill: Organization=`{{owner}}`, Repository=`{{repo}}`, Workflow filename=`release-please.yml` (the CALLER workflow; npm authorizes the entry point), Environment name=blank → Save.

    **If the project uses Postgres (postgres module chosen):**
    - Start Docker Desktop (no link — open the app). The scaffold's docker-compose.yml expects it. Verify with `docker info` → no error means it's running.
    - First migration: `pnpm db:migrate` from the api dir.

    **Project lives at:** `./<project-name>`. Open with your editor.

## Conventions to honor

- **No PRs, no worktrees.** Work directly on `main`.
- **Substitute `{{app_name}}` everywhere** — in path names and file contents.
- **Don't overwrite files the user created** if the project directory already had content. If the directory isn't empty, ask before continuing; offer `retrofit` instead.
- **Run `setup-labels.sh` only after the GitHub repo exists.** The script needs an authenticated `gh` and a repository to label; if either is missing, hand the command to the user.
- **One commit** for the initial scaffold. Don't split into ten small commits.
