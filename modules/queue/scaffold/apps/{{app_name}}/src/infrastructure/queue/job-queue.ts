import { makeWithDefaults } from "drizzle-orm/effect-postgres"
import { Context, Data, Effect, Layer, Schema } from "effect"
import { SqlClient } from "effect/sql"
import { jobsTable } from "./jobs-schema"

export class QueueError extends Data.TaggedError("QueueError")<{ readonly cause: unknown }> {}

// Retries before a job is parked as `failed`.
const MAX_ATTEMPTS = 3

// `payload` is jsonb, so it stays unknown until the job's handler decodes it.
const ClaimedRow = Schema.Struct({
	id: Schema.BigIntFromString,
	type: Schema.String,
	payload: Schema.Unknown,
})

export type ClaimedJob = typeof ClaimedRow.Type

export class JobQueue extends Context.Service<
	JobQueue,
	{
		readonly enqueue: (type: string, payload: unknown) => Effect.Effect<void, QueueError>
		// Atomically claim up to `limit` pending (or stale-processing) rows.
		readonly claim: (limit: number) => Effect.Effect<ReadonlyArray<ClaimedJob>, QueueError>
		readonly complete: (id: bigint) => Effect.Effect<void, QueueError>
		// Re-queue for retry until attempts exhaust, then park as `failed`.
		readonly fail: (id: bigint, error: string) => Effect.Effect<void, QueueError>
	}
>()("JobQueue") {}

export const JobQueueLive = Layer.effect(
	JobQueue,
	Effect.gen(function* () {
		const db = yield* makeWithDefaults()
		const sql = yield* SqlClient.SqlClient

		const wrap = <A, R>(effect: Effect.Effect<A, unknown, R>): Effect.Effect<A, QueueError, R> =>
			effect.pipe(Effect.mapError((cause) => new QueueError({ cause })))

		const enqueue = (type: string, payload: unknown) =>
			wrap(db.insert(jobsTable).values({ type, payload })).pipe(Effect.asVoid)

		const claim = (limit: number) =>
			wrap(
				sql`
					UPDATE jobs
					SET status = 'processing', claimed_at = now(), updated_at = now()
					WHERE id IN (
						SELECT id FROM jobs
						WHERE status = 'pending'
							OR (status = 'processing' AND claimed_at < now() - interval '2 minutes')
						ORDER BY created_at
						LIMIT ${limit}
						FOR UPDATE SKIP LOCKED
					)
					RETURNING id::text AS id, type, payload
				`.pipe(Effect.flatMap(Schema.decodeUnknownEffect(Schema.Array(ClaimedRow)))),
			)

		const complete = (id: bigint) =>
			wrap(
				sql`UPDATE jobs SET status = 'done', error = NULL, updated_at = now() WHERE id = ${id}`,
			).pipe(Effect.asVoid)

		const fail = (id: bigint, error: string) =>
			wrap(
				sql`
					UPDATE jobs
					SET attempts = attempts + 1,
						status = CASE WHEN attempts + 1 >= ${MAX_ATTEMPTS} THEN 'failed' ELSE 'pending' END,
						error = ${error}, updated_at = now()
					WHERE id = ${id}
				`,
			).pipe(Effect.asVoid)

		return JobQueue.of({ enqueue, claim, complete, fail })
	}),
)
