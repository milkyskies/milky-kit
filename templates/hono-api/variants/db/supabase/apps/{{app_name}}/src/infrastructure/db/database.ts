import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres"
import { Pool } from "pg"
import type { Bindings } from "../env"

// Single Drizzle handle every repository takes. Built once per request (in `presentation/middleware/repositories.ts`) and shared across all repositories, so one Workers invocation holds one pool.
export type Database = NodePgDatabase

export const makeDatabase = (env: Bindings): Database => {
	// The pool belongs to one request, because Workers refuses to reuse a socket across requests. It connects on the first query.
	const pool = new Pool({
		connectionString: env.HYPERDRIVE.connectionString,
		// A Worker request may hold only a few outbound connections, and Hyperdrive does the real pooling.
		max: 5,
	})

	// Without a listener, an `error` event from an idle connection is thrown as an uncaught exception.
	pool.on("error", (error) => console.error("[database] idle connection failed", error))

	return drizzle(pool)
}
