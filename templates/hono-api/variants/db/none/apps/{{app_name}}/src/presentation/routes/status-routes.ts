import { Hono } from "hono"
import { getStatus } from "../../application/use-case/get-status"
import type { Bindings } from "../../infrastructure/env"
import type { StartTimeVariables } from "../middleware/start-time"

export const statusRoutes = new Hono<{ Bindings: Bindings; Variables: StartTimeVariables }>().get(
	"/api/status",
	(context) => {
		const { status, uptimeSeconds } = getStatus(context.var.startedAt, new Date())

		return context.json({ status, uptimeSeconds })
	},
)
