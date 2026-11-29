---
name: heroui-react
description: "HeroUI v3 React component library (Tailwind CSS v4 + React Aria). Use when working with HeroUI components, installing HeroUI, customizing HeroUI themes, or accessing HeroUI component documentation."
---

# HeroUI v3 React

HeroUI v3 is a component library built on Tailwind CSS v4 and React Aria Components. Facts below were checked against `@heroui/react` 3.2.8 on 2026-11-29. The installed docs win over this file.

HeroUI v2 knowledge does not apply: v3 has no provider, no `framer-motion`, no `@heroui/theme`, and its components are compound (`<Card><Card.Header>`).

## Documentation

1. **Installed package.** In the directory that depends on HeroUI, read `node_modules/@heroui/react/docs/llms.txt`, then `docs/components/<kebab-name>.md` or `docs/guides/<name>.md`. The files match the installed version.
2. **CSS and tokens.** `node_modules/@heroui/styles/dist/themes/default/variables.css` lists every theme variable. `node_modules/@heroui/styles/dist/components/` holds each component's BEM styles.
3. **Web**, for a project without the package:
   - Index: <https://heroui.com/react/llms.txt>
   - One component: `https://heroui.com/docs/react/components/<kebab-name>.mdx`
   - Everything: <https://heroui.com/react/llms-full.txt>

## Installation

Requires React 19 or later and Tailwind CSS v4.

```bash
pnpm add @heroui/styles @heroui/react
```

In the main CSS file, Tailwind comes first:

```css
@import "tailwindcss";
@import "@heroui/styles";
```

Put `bg-background text-foreground` on `body`. Dark mode is the `dark` class or `data-theme="dark"` on `<html>`; `useTheme("system")` from `@heroui/react` sets both from the OS preference.

## Component pattern

```tsx
<Card>
	<Card.Header>
		<Card.Title>Title</Card.Title>
		<Card.Description>Description</Card.Description>
	</Card.Header>
	<Card.Content>{/* Content */}</Card.Content>
	<Card.Footer>{/* Actions */}</Card.Footer>
</Card>
```

## Theming

- Override CSS variables such as `--accent`, `--background` and `--radius`. HeroUI declares them inside a cascade layer, so pair every unlayered `:root` override with a `.dark, [data-theme="dark"]` override.
- A full named theme is a `[data-theme="<name>"]` block that sets the whole token set. Follow `docs/guides/theming.md`.
- Component classes follow BEM (`.button`, `.button--primary`, `.card__header`). Override them in `@layer components`.

## Free and Pro

`@heroui/react` and `@heroui/styles` are Apache-2.0. Its components:

- **Buttons**: Button, ButtonGroup, CloseButton, ToggleButton, ToggleButtonGroup
- **Forms**: Checkbox, CheckboxGroup, Description, ErrorMessage, FieldError, Fieldset, Form, Input, InputGroup, InputOTP, Label, NumberField, RadioGroup, SearchField, TextArea, TextField, Slider, Switch
- **Pickers and dates**: Autocomplete, ComboBox, Select, ListBox, Dropdown, TagGroup, Calendar, DateField, DatePicker, DateRangePicker, RangeCalendar, TimeField, ColorArea, ColorField, ColorPicker, ColorSlider, ColorSwatch, ColorSwatchPicker
- **Navigation**: Accordion, Breadcrumbs, Disclosure, DisclosureGroup, Link, Pagination, Tabs, Toolbar
- **Overlays**: AlertDialog, Drawer, Modal, Popover, Sheet, Toast, Tooltip
- **Display and feedback**: Alert, Avatar, AvatarGroup, Badge, Card, Chip, Kbd, Meter, ProgressBar, ProgressCircle, ScrollShadow, Separator, Skeleton, Spinner, Surface, Table, Typography

HeroUI Pro (`@heroui-pro/react`) is paid and per license: app shells (AppLayout, Navbar, Sidebar, Resizable), DataGrid, ListView, FileTree, Kanban, Timeline, Agenda, charts and KPI blocks, Command, ContextMenu, Stepper, Segment, Carousel, extra inputs (DropZone, RichTextEditor, NativeSelect, NumberStepper, Rating, EmojiPicker), and AI chat components (ChatMessage, PromptInput, Markdown, CodeBlock and more). Install it only for a user who owns a license: `npx heroui-pro@latest login`, then `npx heroui-pro@latest install`. CI authenticates with `HEROUI_AUTH_TOKEN`. Add `@import "@heroui-pro/react/css";` to the CSS. Pro source must not be published. Prices: <https://heroui.com/pricing>.

## Optional MCP server

HeroUI publishes an MCP server with component docs (Node 22 or later):

```bash
claude mcp add heroui-react -- npx -y @heroui/react-mcp@latest
```
