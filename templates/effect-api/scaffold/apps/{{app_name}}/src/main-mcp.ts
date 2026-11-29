import { BunRuntime } from "@effect/platform-bun"
import { Layer, Logger } from "effect"
import { IdGeneratorLive } from "./domain/services/id-generator"
import { PostRepositoryLive } from "./infrastructure/db/post-repository"
import { SqlLive } from "./infrastructure/db/sql-live"
import { McpServerStdioLive } from "./presentation/mcp/server"

// Stdout is the MCP protocol wire and the default logger writes there, so every log line is sent to stderr.
McpServerStdioLive.pipe(
	Layer.provide(PostRepositoryLive),
	Layer.provide(IdGeneratorLive),
	Layer.provide(SqlLive),
	Layer.provide(Layer.succeed(Logger.LogToStderr, true)),
	Layer.launch,
	BunRuntime.runMain,
)
