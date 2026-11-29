---
paths:
  - "**/package.json"
  - "pnpm-workspace.yaml"
  - "pnpm-lock.yaml"
  - "**/tsconfig*.json"
---

# pnpm Workspace

- Use `pnpm` as the JavaScript package manager
- `pnpm add <package>` to add dependencies — never edit `package.json` by hand
- pnpm workspaces cover `apps/*` and `packages/*`
- **Worktrees don't share `node_modules`** — always run `pnpm install` after creating a worktree
- Settings go in `pnpm-workspace.yaml`. An unknown key there fails the command under the pinned pnpm version.
- Flags for pnpm go before the script name: `pnpm -r --if-present run <script>`. Everything after the script name is passed to the script.
