import app from "./app"
import { readBindings } from "./infrastructure/bun-env"

const server = Bun.serve({
	port: Number(process.env.PORT ?? 3000),
	fetch: (request) => app.fetch(request, readBindings(process.env)),
})

console.log(`listening on ${server.url}`)

// A container's PID 1 ignores SIGTERM unless the process registers a handler. `stop()` resolves after the in-flight requests have been answered.
process.once("SIGTERM", async () => {
	await server.stop()
	process.exit(0)
})
