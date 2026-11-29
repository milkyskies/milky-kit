---
paths:
  - "package.json"
  - "pnpm-workspace.yaml"
  - "pnpm-lock.yaml"
---

# pnpm supply-chain security

pnpm-specific controls. Runtime-neutral CI rules (OSV-Scanner, zizmor, pinned actions, no-GitHub-context-in-run) live in `modules/security/rules/security.md`.

Compromised npm packages are a recurring threat. The pattern is consistent: an attacker gains publish access to a popular package, ships a new patch version with malicious code (often in a postinstall script), and CI runners + dev machines auto-install it within minutes due to caret ranges. The bad version is detected and removed within hours — but a single `pnpm install` is enough to compromise a dev machine or CI runner.

This module ships layered controls so each stage of the attack is blocked by at least one mechanism.

## Where these settings live

**Every pnpm setting below lives in `pnpm-workspace.yaml`, at the top level.** Since pnpm 11, a project `.npmrc` supplies only registry, credential and network keys, and the `pnpm` key in `package.json` is not read. A setting left in either old place does nothing while the install still succeeds.

Check with `pnpm config get <setting>`. `undefined` means the setting is not applied from the project.

## 1-day version cooldown

`minimumReleaseAge: 1440` (minutes). pnpm refuses to install any package version published less than a day ago. Compromised versions are typically detected within hours.

`.ncurc.json` mirrors the window for `npm-check-updates`. `.github/dependabot.yml` mirrors it with `cooldown: { default-days: 1 }`.

**Bypassing for an urgent patch** (e.g. a CVE that just dropped): list the package under `minimumReleaseAgeExclude` in a PR with a written justification. Remove the entry once the window for that version has passed. Excluded packages still go through safe-chain and OSV-Scanner.

## Aikido safe-chain

CI downloads a pinned release of the safe-chain installer, checks its SHA-256, and runs it with `--ci` **before** `pnpm install`. The installed PATH shims check every package against Aikido's feed of known-malicious releases. Bump the version and the checksum together.

safe-chain applies its own minimum package age, 48 hours by default. CI sets `SAFE_CHAIN_MINIMUM_PACKAGE_AGE_HOURS: "24"` so safe-chain accepts the same versions pnpm accepts.

**Local dev** (one-time per machine, not set up automatically): follow the install instructions in the safe-chain README.

## Install-script allowlist

`pnpm-workspace.yaml` declares `allowBuilds`, a map of package name to `true` or `false`. pnpm disables `preinstall`/`install`/`postinstall` scripts by default; only packages set to `true` can run them. An install fails when a dependency has a build script the map does not mention. Adding a new package to the map requires a PR.

The risky moment is bumping an already-allowlisted package — a compromised version inherits the allowance. The cooldown + safe-chain mitigate that.

A dependency that ships AI agent skills waits for approval as well. `permissions.<package>.skills` allows or denies them. The scaffold denies drizzle-kit's.

## Pinned package manager

`package.json` carries `packageManager: "pnpm@<version>"` and `engines.node`, and `pnpm-workspace.yaml` sets `engineStrict: true`. pnpm downloads and runs the pinned version itself, so Corepack is not needed. Install fails on a Node version outside `engines.node`. CI uses the exact pnpm version from `package.json`.

## Lockfile + frozen install

`pnpm-lock.yaml` is committed. CI runs `pnpm install --frozen-lockfile` so any drift between the lockfile and `package.json` fails the build instead of silently re-resolving (which would defeat the cooldown + trust-policy checks applied locally).

## Trust policy

`pnpm-workspace.yaml` sets `trustPolicy: no-downgrade`. Refuses install if a package's trust level decreased compared to previously installed versions (e.g. previously published with provenance, new version doesn't). Catches the common compromise pattern where an attacker republishes from a stolen account without the original signing setup.

For legitimate exceptions: `trustPolicyExclude` (package names that bypass) or `trustPolicyIgnoreAfter` (skip for versions older than a duration). Use sparingly with written justification.

## Block exotic transitive deps

`blockExoticSubdeps: true`. Direct deps can still resolve from git URLs / tarballs / local paths when explicitly declared, but a transitive dep can never drag in code from outside the registry.

## Transitive dep overrides

`overrides` pins a vulnerable transitive dep to a fixed version when the direct dep hasn't patched yet. Document each pin with a YAML comment directly above it:

```yaml
overrides:
  # GHSA-gv7w-rqvm-qjhr - esbuild < 0.28.1 has a dev-server request smuggling flaw.
  esbuild: "^0.28.1"
```

Each override should:

1. Reference an OSV / CVE id in the comment above it so a future reader knows why the pin exists.
2. Be removed once the upstream direct deps have caught up — leaving stale overrides locks you out of legitimate version bumps.

Scope a pin to a major line (`ws@^7.0.0: "^7.5.11"`) when several majors of the same package are live in the tree, so no consumer is forced across a major boundary.

OSV-Scanner CI surfaces these advisories — when a new advisory lands, add the override + commit the updated lockfile.

## Cooldown / zizmor mismatch (intentional)

zizmor's `dependabot-cooldown` rule wants ≥7 days. Our cooldown is 1 day — the window is a tradeoff between catching bad releases and not blocking urgent fixes. Suppress with an inline ignore so zizmor stays useful for the rules that matter:

```yaml
default-days: 1 # zizmor: ignore[dependabot-cooldown]
```

## When you bump dependencies

- Use Dependabot PRs (auto-respects cooldown). For urgent off-cycle bumps, list the package under `minimumReleaseAgeExclude` with a justification, then remove once the cooldown passes.
- Never `pnpm update` blindly without reviewing the diff — that bypasses cooldown awareness for direct deps you're choosing to bump.
- After bumping, commit the updated `pnpm-lock.yaml`. CI's `--frozen-lockfile` will fail otherwise.
