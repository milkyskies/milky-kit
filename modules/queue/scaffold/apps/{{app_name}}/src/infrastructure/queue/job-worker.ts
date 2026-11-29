import { Cause, Effect, Match } from "effect"
import { type ClaimedJob, JobQueue } from "./job-queue"
import { pollerLayer } from "./poller"

// How many jobs to claim and run per poll, and how often to poll when idle.
const BATCH = 5
const CONCURRENCY = 3
const IDLE = "2 seconds"

// Add a Match.when per job type, and decode job.payload with Schema inside the handler.
const handle = (job: ClaimedJob): Effect.Effect<void, unknown> =>
	Match.value(job.type).pipe(
		// Match.when("send-email", () =>
		// 	Schema.decodeUnknownEffect(SendEmailPayload)(job.payload).pipe(Effect.flatMap(sendEmail)),
		// ),
		Match.orElse(() => Effect.logWarning(`no handler for job type "${job.type}"`)),
	)

const processJob = (job: ClaimedJob) =>
	Effect.gen(function* () {
		const queue = yield* JobQueue

		yield* handle(job).pipe(
			Effect.andThen(queue.complete(job.id)),
			Effect.catchCause((cause) =>
				Cause.hasInterrupts(cause) ? Effect.interrupt : queue.fail(job.id, Cause.pretty(cause)),
			),
		)
	})

// Runs for the app's lifetime once merged into AppLive.
export const JobWorkerLive = pollerLayer({
	name: "jobs",
	claim: JobQueue.use((queue) => queue.claim(BATCH)),
	process: processJob,
	idle: IDLE,
	concurrency: CONCURRENCY,
})
