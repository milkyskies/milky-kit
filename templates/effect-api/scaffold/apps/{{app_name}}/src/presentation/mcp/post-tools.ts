import { Effect, Schema } from "effect"
import { Tool, Toolkit } from "effect/ai"
import { CreatePostInput, createPost } from "../../application/use-case/create-post"
import { GetPostInput, getPost } from "../../application/use-case/get-post"
import { listPosts } from "../../application/use-case/list-posts"
import { Post } from "../../domain/models/post"
import { PostNotFound } from "../../domain/models/post-not-found"
import type { PostRepository } from "../../domain/repositories/post-repository"
import type { IdGenerator } from "../../domain/services/id-generator"

const CreatePostTool = Tool.make("CreatePost", {
	description: "Create a new post",
	parameters: CreatePostInput,
	success: Post,
})

const GetPostTool = Tool.make("GetPost", {
	description: "Get a single post by id",
	parameters: GetPostInput,
	success: Post,
	failure: PostNotFound,
})

// MCP structuredContent must be an object, so a list result is wrapped in a single-key struct.
const ListPostsTool = Tool.make("ListPosts", {
	description: "List all posts",
	success: Schema.Struct({ posts: Schema.Array(Post) }),
})

export const PostsToolkit = Toolkit.make(CreatePostTool, GetPostTool, ListPostsTool)

// App-wide services are captured when the layer is built, because a tool's `dependencies` field marks per-request services that only MCP middleware can provide.
export const PostsToolHandlersLive = PostsToolkit.toLayer(
	Effect.gen(function* () {
		const services = yield* Effect.context<PostRepository | IdGenerator>()

		return {
			CreatePost: (input) => createPost(input).pipe(Effect.orDie, Effect.provide(services)),
			GetPost: (input) =>
				getPost(input).pipe(
					Effect.catchTag("DbError", (error) => Effect.die(error)),
					Effect.provide(services),
				),
			ListPosts: () =>
				listPosts({}).pipe(
					Effect.map((posts) => ({ posts })),
					Effect.orDie,
					Effect.provide(services),
				),
		}
	}),
)
