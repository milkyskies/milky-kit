---
paths:
  - "package.json"
  - "bunfig.toml"
  - "bun.lock"
  - "bun.lockb"
---

# Bun supply-chain security

Bun offers fewer supply-chain controls than pnpm. This file records which controls Bun has and which it lacks. Runtime-neutral CI rules (OSV-Scanner, zizmor, pinned actions) live in `modules/security/rules/security.md`.

## What Bun offers

### Version cooldown

The root `bunfig.toml` sets `minimumReleaseAge = 86400` (seconds) under `[install]`. Bun refuses to resolve any version published less than a day ago. The setting applies when Bun resolves a new version, not when it installs what `bun.lock` already records.

**Bypassing for an urgent patch:** list the package under `minimumReleaseAgeExcludes` in a PR with a written justification. Remove the entry once the window for that version has passed.

### `trustedDependencies`

Lists the packages allowed to run install scripts:

```json
{
  "trustedDependencies": ["@biomejs/biome", "esbuild"]
}
```

Without the field, Bun trusts its built-in default list, for packages from the npm registry only. Writing the field replaces the default list, and `[]` trusts nothing. Git, file and GitHub dependencies need an explicit entry. Adding to this list requires a PR. A bump of an already-trusted package inherits the allowance, so review the diff.

### Security scanner

`[install.security] scanner = "<package>"` in `bunfig.toml` runs a scanner package during install. A fatal finding stops the install. A warning stops the install in CI.

### Frozen lockfile

`bun install --frozen-lockfile` in CI fails the build if `bun.lock` is out of sync with `package.json`.

### Lockfile is committed

`bun.lock` (text) goes in git. Text is the default since Bun 1.2, so a PR shows the diff and a human can resolve a merge conflict. A legacy project with `bun.lockb` (binary) migrates with `bun install --save-text-lockfile --frozen-lockfile --lockfile-only` and deletes `bun.lockb`.

## What Bun does NOT offer (gaps)

### No trust policy

Bun has no equivalent of pnpm's `trustPolicy: no-downgrade`. A package that switches from provenance-signed to unsigned installs silently.

**Mitigation:** manual diff review on lockfile changes.

### No `blockExoticSubdeps`

A transitive dependency can resolve from a git URL or tarball if a direct dependency declares it that way. pnpm blocks this. Bun does not.

**Mitigation:** audit `bun.lock` for non-registry sources.

### Narrower overrides

Root `overrides` (or `resolutions`) pins a transitive dependency. Bun supports one level of nesting and version-scoped keys, and does not support pnpm's `"-"` removal form.

## safe-chain

CI installs a pinned, checksum-verified safe-chain release before `bun install`, and sets `SAFE_CHAIN_MINIMUM_PACKAGE_AGE_HOURS: "24"` to match the Bun cooldown. A package already in Bun's cache bypasses the safe-chain proxy.

## When to use Bun anyway

- Single-app projects where you accept the gaps.
- Bun-runtime backends.
- Personal scripts (`templates/bun-scripts`).

For multi-app monorepos with anything serious in production, prefer `modules/pnpm`. pnpm has the trust policy and the exotic-dependency block.
