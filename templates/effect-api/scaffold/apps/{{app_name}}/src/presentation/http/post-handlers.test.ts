import { describe, expect, it } from "@effect/vitest"
import { Effect, Layer, Option } from "effect"
import { HttpRouter, HttpServer } from "effect/http"
import { HttpApiBuilder } from "effect/http-api"
import { DbError, PostRepository } from "../../domain/repositories/post-repository"
import { IdGeneratorLive } from "../../domain/services/id-generator"
import { Api } from "./api"
import { PostsHandlersLive } from "./post-handlers"

const unknownId = "01902d4e-7a1c-7c3f-bf2a-1e9d8c4a2b10"

// Postgres rejects a comparison between a uuid column and malformed text, so every other id fails the way the real query does.
const UuidColumnPostRepository = Layer.succeed(PostRepository, {
	findAll: () => Effect.succeed([]),
	findById: (id) =>
		id === unknownId
			? Effect.succeed(Option.none())
			: Effect.fail(new DbError({ cause: "invalid input syntax for type uuid" })),
	create: () => Effect.die("not implemented"),
	update: () => Effect.die("not implemented"),
	delete: () => Effect.die("not implemented"),
})

const RoutesLive = HttpApiBuilder.layer(Api).pipe(
	Layer.provide(PostsHandlersLive),
	HttpRouter.provideRequest(Layer.mergeAll(UuidColumnPostRepository, IdGeneratorLive)),
	Layer.provide(HttpServer.layerServices),
)

const statusOf = (path: string) =>
	Effect.acquireUseRelease(
		Effect.sync(() => HttpRouter.toWebHandler(RoutesLive, { disableLogger: true })),
		(app) =>
			Effect.promise(() => app.handler(new Request(`http://localhost${path}`))).pipe(
				Effect.map((response) => response.status),
			),
		(app) => Effect.promise(() => app.dispose()),
	)

describe("GET /api/posts/:id", () => {
	it.effect("a malformed id is a 400, not a 500", () =>
		Effect.gen(function* () {
			expect(yield* statusOf("/api/posts/not-a-uuid")).toBe(400)
		}),
	)

	it.effect("an unknown id is a 404", () =>
		Effect.gen(function* () {
			expect(yield* statusOf(`/api/posts/${unknownId}`)).toBe(404)
		}),
	)
})
