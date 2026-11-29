---
paths:
  - "**/index.html"
  - "**/*.css"
  - "**/*.tsx"
  - "**/*.webmanifest"
  - "**/vite.config.ts"
---

# Phone-first PWA

Applies to an app that people use on a phone or install to a home screen. Browser support below was checked on 2026-11-29.

## Viewport

```html
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
```

- `viewport-fit=cover` draws the page under the notch and the home indicator. Add the safe-area padding below in the same change.
- Never set `user-scalable=no` or `maximum-scale=1`. WCAG 1.4.4 requires text to resize to 200%.

## Safe areas

- Pad every bar or button fixed to a screen edge with the inset for that edge, keeping a minimum for devices with no inset: `pb-[max(0.75rem,env(safe-area-inset-bottom))]`.
- The same applies to full-screen layouts, bottom sheets and toasts.

## Height and keyboard

- Size full-height layouts with `min-h-dvh`. `dvh` follows the browser toolbars; `min-h-screen` (`100vh`) does not.
- The on-screen keyboard leaves viewport units unchanged by default. `interactive-widget=resizes-content` in the viewport meta changes that on Chrome and Firefox for Android. Safari lists support from the 27.3 beta, so a form must also work on iOS without it.

## Touch targets

- Make every tap target at least 44×44 CSS px (`min-h-11 min-w-11`). Apple's default control size is 44×44 pt and Android asks for 48×48 dp. WCAG 2.2 AA sets a floor of 24×24 CSS px.
- Never hide an action behind hover alone.

## Installable manifest

Chrome offers installation over HTTPS when the web app manifest has:

- `name` or `short_name`
- `icons` with a 192px and a 512px entry
- `start_url`
- `display` set to `standalone`, `fullscreen`, `minimal-ui` or `window-controls-overlay`
- no `prefer_related_applications: true`

Also set:

- `id`, so the app keeps its identity if `start_url` changes.
- A separate icon with `"purpose": "maskable"`, with the artwork inside a centre circle whose radius is 40% of the width.
- `<link rel="apple-touch-icon" href="/apple-touch-icon.png">` (180×180). iOS uses it in preference to the manifest icons.

## iOS

- Safari has no `beforeinstallprompt` event. Show "Share, then Add to Home Screen" instructions instead of an install button.
- From iOS 26, a site added to the Home Screen opens as a web app by default, and the user can turn that off.

## Service worker

Installation does not require a service worker according to MDN. Add one when the app needs offline use or push: `vite-plugin-pwa` (2.x supports Vite 8) generates it and the manifest.
