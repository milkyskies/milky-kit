import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js"
import postgres from "postgres"
import type { Bindings } from "../env"

// Single Drizzle handle every repository takes. Built once per request
// (in `presentation/middleware/repositories.ts`) and shared across all repos
// so we don't spin up multiple postgres-js clients per Workers invocation.
export type Database = PostgresJsDatabase

export const makeDatabase = (env: Bindings): Database => {
	// Prepared statements stay on because Hyperdrive does not reliably serve postgres.js with `prepare: false`.
	const sql = postgres(env.HYPERDRIVE.connectionString, {
		// A Worker request may hold only a few outbound connections, and Hyperdrive does the real pooling.
		max: 5,
		// The schema has no array columns, so skipping the type fetch saves a round trip per request.
		fetch_types: false,
	})

	return drizzle(sql)
}
