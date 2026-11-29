import { createMiddleware } from "hono/factory"

export type StartTimeVariables = { startedAt: Date }

// Workers reads the Unix epoch while modules load, so the start time is taken from the first request an isolate or process serves.
let startedAt: Date | undefined

export const startTimeMiddleware = createMiddleware<{ Variables: StartTimeVariables }>(
	async (context, next) => {
		startedAt ??= new Date()
		context.set("startedAt", startedAt)
		await next()
	},
)
