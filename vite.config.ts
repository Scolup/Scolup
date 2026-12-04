import path from "path"
import { execSync } from "node:child_process"
import { realpathSync } from "node:fs"
import { createRequire } from "node:module"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig, loadEnv } from "vite"
import { VitePWA } from "vite-plugin-pwa"

const { version } = createRequire(import.meta.url)("./package.json") as {
  version: string
}

// Keep relative and aliased imports on the same URL on Windows, even if the
// terminal opened the checkout using a different case.
const root = realpathSync.native(import.meta.dirname)

// The build id is the commit Scolup was built from, so a released CalVer version
// can still be told apart from the next rebuild of it.
function commitHash(): string {
  try {
    return execSync("git rev-parse --short HEAD", {
      cwd: import.meta.dirname,
      stdio: ["ignore", "pipe", "ignore"],
    })
      .toString()
      .trim()
  } catch {
    // No git available (exported tarball, minimal docker image): build anyway.
    return "unknown"
  }
}

export default defineConfig(({ mode }) => ({
  root,
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // On enregistre le worker nous-mêmes (src/services/serviceWorker.ts),
      // pour chercher une mise à jour à chaque ouverture de l'app.
      injectRegister: false,
      // Le manifeste est écrit à la main dans public/manifest.webmanifest.
      manifest: false,
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,jpg,ico,webmanifest,woff2}"],
        // Worker des visionneurs Office : chargé à la demande, trop gros pour
        // le precache Workbox (2 Mo) et inutile hors ligne (les pièces jointes
        // sont déjà récupérées via le réseau).
        globIgnores: ["**/render-worker-*.js"],
        // Les routes de l'app sont côté client : on sert index.html.
        navigateFallback: "/index.html",
        cleanupOutdatedCaches: true,
        // La nouvelle version prend le relais dès qu'elle est téléchargée ;
        // la page se recharge alors pour servir le cache à jour.
        skipWaiting: true,
        clientsClaim: true,
      },
    }),
  ],
  define: {
    __APP_VERSION__: JSON.stringify(version),
    __APP_BUILD__: JSON.stringify(commitHash()),
    "import.meta.env.VITE_PROCSY_URL": JSON.stringify(
      (mode === "development" &&
        (process.env.VITE_PROCSY_URL || loadEnv(mode, root).VITE_PROCSY_URL)) ||
        "https://proxy.scolup.com"
    ),
  },
  resolve: {
    alias: {
      "@": path.resolve(root, "src"),
    },
  },
  optimizeDeps: {
    // The chalet loads on demand. Prebundle its libraries before someone opens the invitation.
    include: [
      "litedirecte",
      "three",
      "three/addons/geometries/RoundedBoxGeometry.js",
    ],
  },
  server: {
    host: true,
    port: 2326,
    allowedHosts: true,
  },
}))
