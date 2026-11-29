import { I18nProvider, RouterProvider } from "@heroui/react"
import { type NavigateOptions, type ToOptions, useRouter } from "@tanstack/react-router"
import type { ReactNode } from "react"

type RoutePath = NonNullable<ToOptions["to"]>

// Matches `https:`, `mailto:` and other absolute URLs.
type ExternalHref = `${string}:${string}`

declare module "react-aria-components" {
	interface RouterConfig {
		href: RoutePath | ExternalHref
		routerOptions: Omit<NavigateOptions, keyof ToOptions>
	}
}

// React Aria passes external links through the router hooks too, and the router would treat them as paths.
const isExternalHref = (href: RoutePath | ExternalHref): href is ExternalHref => URL.canParse(href)

interface AppProvidersProps {
	children: ReactNode
}

export function AppProviders(props: AppProvidersProps) {
	const router = useRouter()

	return (
		<I18nProvider locale="en">
			<RouterProvider
				navigate={(href, options) => {
					if (isExternalHref(href)) return router.navigate({ ...options, href })

					return router.navigate({ ...options, to: href })
				}}
				useHref={(href) => (isExternalHref(href) ? href : router.buildLocation({ to: href }).href)}
			>
				{props.children}
			</RouterProvider>
		</I18nProvider>
	)
}
