import { describe, expect, it } from "vitest"

const waitUntilListening = async (stdout: ReadableStream<Uint8Array>): Promise<void> => {
	const reader = stdout.getReader()
	const decoder = new TextDecoder()
	let output = ""

	while (!output.includes("listening on")) {
		const chunk = await reader.read()

		if (chunk.done) throw new Error(`the server exited before listening: ${output}`)

		output += decoder.decode(chunk.value)
	}
}

describe("server process", () => {
	it("SIGTERM stops the server and exits with code 0", async () => {
		const server = Bun.spawn([process.execPath, `${import.meta.dir}/main.ts`], {
			env: { ...process.env, PORT: "0" },
			stdout: "pipe",
			timeout: 4000,
			killSignal: "SIGKILL",
		})

		await waitUntilListening(server.stdout)
		server.kill("SIGTERM")
		await server.exited

		expect(server.signalCode).toBeNull()
		expect(server.exitCode).toBe(0)
	})
})
