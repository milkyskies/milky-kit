import { Cause, type Duration, Effect, Layer } from "effect"

/**
 * Generic worker for any `FOR UPDATE SKIP LOCKED` Postgres queue. It owns the loop only: which table, how to claim and how to process an item are injected.
 */
export interface PollerOptions<A, E, R> {
	readonly name: string
	// Atomically claim up to a batch of work items (the claim marks them in-progress).
	readonly claim: Effect.Effect<ReadonlyArray<A>, E, R>
	// Process one claimed item to completion. Must record its own success or failure; a failure that escapes is logged and does not abort the sibling items.
	readonly process: (item: A) => Effect.Effect<void, E, R>
	// How long to wait before polling again when a claim returns nothing.
	readonly idle: Duration.Input
	// Max items processed concurrently within a claimed batch.
	readonly concurrency: number
}

// Interruption is how the daemon shuts down, so it is passed on and only real failures and defects are logged.
const logFailure =
	(message: string) =>
	<E>(cause: Cause.Cause<E>) =>
		Cause.hasInterrupts(cause) ? Effect.interrupt : Effect.logError(message, cause)

const runBatch = <A, E, R>(
	options: PollerOptions<A, E, R>,
	items: ReadonlyArray<A>,
): Effect.Effect<void, never, R> => {
	if (items.length === 0) {
		return Effect.sleep(options.idle)
	}

	return Effect.forEach(
		items,
		(item) =>
			options
				.process(item)
				.pipe(Effect.catchCause(logFailure(`poller "${options.name}" item failed`))),
		{ concurrency: options.concurrency, discard: true },
	)
}

const tick = <A, E, R>(options: PollerOptions<A, E, R>): Effect.Effect<void, never, R> =>
	options.claim.pipe(
		Effect.flatMap((items) => runBatch(options, items)),
		Effect.catchCause((cause) =>
			logFailure(`poller "${options.name}" claim failed`)(cause).pipe(
				Effect.andThen(Effect.sleep(options.idle)),
			),
		),
	)

// Every tick logs and swallows its own failures, so the loop lives as long as the process.
export const runPoller = <A, E, R>(
	options: PollerOptions<A, E, R>,
): Effect.Effect<never, never, R> => tick(options).pipe(Effect.forever)

// Forks the poller as a daemon that runs while the layer's scope is open and is interrupted on shutdown.
export const pollerLayer = <A, E, R>(
	options: PollerOptions<A, E, R>,
): Layer.Layer<never, never, R> =>
	Layer.effectDiscard(
		Effect.logInfo(`poller "${options.name}" started`).pipe(
			Effect.andThen(Effect.forkScoped(runPoller(options))),
		),
	)
