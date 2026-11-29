import { afterAll, describe, expect, it, vi } from "vitest"

// Workers reads the Unix epoch while modules load, so the app is imported with the clock there.
vi.useFakeTimers({ now: 0 })
const { app } = await import("./app")

const env = { CORS_ORIGINS: "http://allowed.test" }

describe("app", () => {
	afterAll(() => {
		vi.useRealTimers()
	})

	// This test has to send the first request the app serves.
	it("measures uptime from the first request, not from module load", async () => {
		vi.advanceTimersByTime(3_600_000)
		const first = await app.request("/api/status", {}, env)

		vi.advanceTimersByTime(90_000)
		const later = await app.request("/api/status", {}, env)

		expect(await first.json()).toMatchObject({ uptimeSeconds: 0 })
		expect(await later.json()).toMatchObject({ uptimeSeconds: 90 })
	})

	it("serves the status route", async () => {
		const response = await app.request("/api/status", {}, env)

		expect(response.status).toBe(200)
		expect(await response.json()).toMatchObject({ status: "ok" })
	})

	it("allows a listed CORS origin and withholds the header from others", async () => {
		const allowed = await app.request(
			"/api/status",
			{ headers: { Origin: "http://allowed.test" } },
			env,
		)
		const other = await app.request(
			"/api/status",
			{ headers: { Origin: "http://other.test" } },
			env,
		)

		expect(allowed.headers.get("access-control-allow-origin")).toBe("http://allowed.test")
		expect(other.headers.get("access-control-allow-origin")).toBeNull()
	})
})
