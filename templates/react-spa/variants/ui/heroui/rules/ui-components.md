---
paths:
  - "**/*.tsx"
  - "**/*.ts"
  - "**/*.css"
---

# UI Components: HeroUI v3

HeroUI v3 is built on Tailwind CSS v4 and React Aria Components. It needs React 19 or later.

## Read the docs before using a component

The installed package ships docs that match the installed version. In the app directory:

- `node_modules/@heroui/react/docs/llms.txt`: index
- `node_modules/@heroui/react/docs/components/<name>.md`: one component, in kebab-case (`combo-box.md`)
- `node_modules/@heroui/react/docs/guides/<name>.md`: theming, styling, dark mode, composition

The `heroui-react` skill covers installation, free versus Pro, and the other doc sources.

## v2 knowledge is wrong here

| v2 | v3 |
|---|---|
| `<HeroUIProvider>` | no provider |
| `framer-motion` | CSS animations |
| `@heroui/theme` and a Tailwind plugin | `@import "@heroui/styles";` in CSS |
| flat props: `<Card title="x">` | compound parts: `<Card><Card.Header>` |
| `color="primary"` | `variant="primary"` |
| `useDisclosure` | `useOverlayState` |

## Components

- Import from `@heroui/react`.
- Use `onPress`, not `onClick`.
- `Button` variants: `primary` (default), `secondary`, `tertiary`, `outline`, `ghost`, `danger`, `danger-soft`. Pick by the weight of the action, not by color.
- Build forms from `Form`, `TextField`, `Label`, `Input`, `Description` and `FieldError`.
- `Checkbox`, `Radio` and `Switch` put the control and its label text inside `.Content`:

```tsx
<Checkbox name="terms">
	<Checkbox.Content>
		<Checkbox.Control>
			<Checkbox.Indicator />
		</Checkbox.Control>
		Accept terms
	</Checkbox.Content>
	<Description>Required to sign up.</Description>
</Checkbox>
```

- Toasts: render `<Toast.Provider />` once, then call `toast("Saved")`.

## Links and routing

`features/shared/providers/app-providers.tsx` connects React Aria links to TanStack Router, so `<Link href="/posts">` navigates on the client and `href` is type-checked against the route tree.

To style a TanStack `<Link>` as a button, pass the variant function. Never wrap a link in a `Button`.

```tsx
<RouterLink to="/posts" className={buttonVariants({ variant: "secondary" })}>
	Posts
</RouterLink>
```

## Theming

- Colors are CSS variables: `--background`, `--foreground`, `--surface`, `--overlay`, `--default`, `--accent`, `--success`, `--warning`, `--danger`, each background with a `-foreground` partner where text sits on it. `--muted` is a text color. `--border`, `--separator`, `--focus` and `--link` complete the set.
- HeroUI has no `--primary`, `--secondary` or `--destructive`. The brand color is `--accent` and the destructive color is `--danger`.
- Override tokens in `assets/styles.css`. Give every `:root` override a matching `.dark, [data-theme="dark"]` rule, because an unlayered `:root` rule beats HeroUI's layered dark block.
- Register a new color with `@theme inline { --color-info: var(--info); }` after defining `--info` for both themes.
- Use the semantic utilities (`bg-surface`, `text-muted`, `bg-accent`), never raw palette classes such as `bg-blue-600`.
- The app starts in the light theme. `useTheme("system")` from `@heroui/react`, called once in `app-providers.tsx`, follows the operating system. Before enabling it, replace the fixed palette classes in the starter routes with semantic utilities.

## Customizing a component

- One instance: pass Tailwind classes in `className`.
- Every instance: override the BEM class in `@layer components`. Blocks are `.button`, modifiers `.button--primary`, elements `.card__header`.
- State styling: target `data-hovered`, `data-pressed`, `data-focus-visible`, `data-pending`, `data-selected`, `data-invalid`.
- A new variant: `tv({ extend: buttonVariants, variants: { ... } })`, with `tv` and `buttonVariants` from `@heroui/react`.

## Free and Pro

Everything in `@heroui/react` is free under Apache-2.0. HeroUI Pro (`@heroui-pro/react`) is paid; it holds app shells (`Sidebar`, `Navbar`, `AppLayout`), `DataGrid`, charts, `Command`, `ContextMenu`, `Stepper`, `Kanban`, `Carousel` and the AI chat components. Never add Pro without the user saying they own a license.

## Project conventions

- Wrappers around HeroUI parts live in `features/shared/components/`.
- Icons come from `lucide-react`.
