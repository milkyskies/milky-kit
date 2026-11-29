---
paths:
  - "**/*.tsx"
  - "**/*.ts"
  - "**/*.css"
  - "**/components.json"
---

# UI Components: shadcn/ui (Base UI)

shadcn/ui copies component source into the project, generated on Base UI (`@base-ui/react`) primitives and styled with Tailwind CSS v4. Docs: <https://ui.shadcn.com/docs>. `ui.shadcn.com/llms.txt` still describes the older Radix setup, so read the component pages instead.

Before using a native HTML element, check whether `features/shared/ui/` has the component, and add it with the command line when it does not.

## Adding components

Run in the app directory, with the version pinned in `package.json`:

```bash
pnpm exec shadcn add button field input
pnpm exec shadcn docs button
```

- Generated components land in `features/shared/ui/` and hooks in `lib/hooks/`. Biome skips `features/shared/ui/`, so put hand-written components in `features/shared/components/`.
- `add chart` installs `recharts`, whose dependency `reselect@5.1.1` fails the `trustPolicy: no-downgrade` setting in `pnpm-workspace.yaml`. Report the failure to the user. Changing the trust policy is their decision.
- `add tooltip` needs a `TooltipProvider` in `features/shared/providers/app-providers.tsx`.

## components.json

`components.json` ships configured, so never run `shadcn init`. `style` is `base-nova`: the `base-` prefix selects Base UI and `nova` is the visual preset. Changing `style` means regenerating every component, which is a migration.

## Base UI, not Radix

- **`render` replaces `asChild`:** `<DialogTrigger render={<Button variant="outline" />}>Open</DialogTrigger>`.
- **Links are not buttons.** Style a TanStack `<Link>` with `buttonVariants`: `<Link to="/posts" className={buttonVariants({ variant: "outline" })}>`.
- **`Drawer` is the Base UI drawer.** Use `swipeDirection`, not vaul's `direction`, and `snapPoint` / `onSnapPointChange` for snap points.
- **Toasts:** add `toast`. The `sonner` component is for the Radix and React Aria styles.
- **Part names differ.** Base UI uses `Popup` and `Backdrop` where Radix used `Content` and `Overlay`. Follow the generated component.

## Forms

Compose forms from `Field`, `FieldGroup`, `FieldLabel` and `FieldError` with the `Input`, `Select` and other generated controls. There is no `form` component to add.

## Icons

Lucide, imported directly from `lucide-react`. `iconLibrary` in `components.json` is `lucide`, so generated components use the same set. Wrapped or branded icons get one file each in `features/shared/icons/`.

## Styling

- `cn` comes from `@/lib/utils`, which re-exports the `cn` package. Generated components import it from `cn` directly.
- Semantic Tailwind classes only: `bg-background`, `text-foreground`, `border-border`.
- Tokens live in `:root` and `.dark` in `assets/styles.css`. Support both themes.
- `styles.css` isolates `#app` and positions `body` for Base UI popups and backdrops. Keep both rules.

## Optional agent tooling

Ask the user before installing either one.

- Official skill: `pnpm dlx skills add shadcn/ui`. It pre-approves `npx shadcn@latest` commands, which run unpinned code without a prompt.
- MCP server, using the pinned version. Add to `.mcp.json` at the project root, with the app's directory:

```json
{
	"mcpServers": {
		"shadcn": {
			"command": "pnpm",
			"args": ["--dir", "apps/<app>", "exec", "shadcn", "mcp"]
		}
	}
}
```
