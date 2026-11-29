import tailwindcss from "@tailwindcss/vite"
import { tanstackRouter } from "@tanstack/router-plugin/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

// Set by `tauri ios dev --host` so a physical device can reach the dev server.
const tauriDevHost = process.env.TAURI_DEV_HOST

export default defineConfig({
	plugins: [
		tailwindcss(),
		tanstackRouter({
			target: "react",
			autoCodeSplitting: true,
			routesDirectory: "./src/app/routes",
		}),
		react(),
	],
	// Keeps Rust compiler errors on screen.
	clearScreen: false,
	server: {
		// Bind to 0.0.0.0 so phones and tablets on the same Wi-Fi can reach http://<lan-ip>:5173; the default localhost bind blocks LAN access.
		host: true,
		// Must match `devUrl` in src-tauri/tauri.conf.json, so a taken port is an error.
		port: 5173,
		strictPort: true,
		...(tauriDevHost ? { hmr: { protocol: "ws", host: tauriDevHost, port: 1421 } } : {}),
		watch: {
			ignored: ["**/src-tauri/**"],
		},
		proxy: {
			"/api": {
				target: "http://localhost:8787",
				changeOrigin: true,
			},
		},
	},
	envPrefix: ["VITE_", "TAURI_ENV_*"],
	build: {
		sourcemap: Boolean(process.env.TAURI_ENV_DEBUG),
		minify: !process.env.TAURI_ENV_DEBUG,
	},
	resolve: {
		alias: {
			"@/": new URL("./src/", import.meta.url).pathname,
		},
	},
})
