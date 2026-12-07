import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

import { prometheusLuaPlugin } from "./src/vite/prometheusLuaPlugin.ts"

// GitHub Pages serves project sites from `https://<user>.github.io/<repo>/`, so
// the production build must be emitted with that base. Local dev/preview keeps
// serving from `/`. Override with `VITE_BASE_PATH` when the repo is renamed or
// when the site is hosted under a custom domain.
const DEFAULT_PAGES_BASE = "/Modified-promtheus-obfuscate-/"

function resolveBase(command: "serve" | "build") {
  if (process.env.VITE_BASE_PATH) {
    return process.env.VITE_BASE_PATH
  }
  return command === "build" ? DEFAULT_PAGES_BASE : "/"
}

export default defineConfig(({ command }) => {
  const base = resolveBase(command)
  const docsPathRegex = /^\/(?:Modified-promtheus-obfuscate-\/)?docs\/?$/
  const rewriteDocsRequest = (url: string) => {
    const [pathname, search = ""] = url.split("?", 2)
    if (!pathname || !docsPathRegex.test(pathname)) {
      return url
    }
    return `/docs/index.html${search ? `?${search}` : ""}`
  }

  return {
    base,
    server: {
      host: "0.0.0.0",
      port: 3000,
      allowedHosts: true,
    },
    preview: {
      host: "0.0.0.0",
      port: 3000,
      allowedHosts: true,
    },
    plugins: [
      {
        name: "serve-docs-index-directly",
        configureServer(server) {
          server.middlewares.use((req, _res, next) => {
            if (req.url) {
              req.url = rewriteDocsRequest(req.url)
            }
            next()
          })
        },
        configurePreviewServer(server) {
          server.middlewares.use((req, _res, next) => {
            if (req.url) {
              req.url = rewriteDocsRequest(req.url)
            }
            next()
          })
        },
      },
      react(),
      tailwindcss(),
      prometheusLuaPlugin(),
    ],
    worker: {
      format: "es",
      plugins: () => [prometheusLuaPlugin()],
    },
    resolve: {
      alias: {
        "@": new URL("./src", import.meta.url).pathname,
      },
    },
    optimizeDeps: {
      exclude: ["wasmoon"],
    },
    test: {
      environment: "node",
      setupFiles: "./src/test/setup.ts",
      exclude: ["src/e2e/**", "node_modules/**", "dist/**"],
    },
  }
})
