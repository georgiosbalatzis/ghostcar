import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The F1 Stories build uses the site origin for canonical and social URLs.
// Standalone builds use the GitHub Pages origin.
const CANONICAL_URL = `${process.env.VITE_F1STORIES_BUILD === "true" ? "https://f1-stories.gr" : "https://georgiosbalatzis.github.io"}/ghostcar/`;

export default defineConfig({
  plugins: [
    react(),
    {
      name: "canonical-url",
      transformIndexHtml: { order: "pre", handler: (html) => html.replaceAll("%CANONICAL_URL%", CANONICAL_URL) },
    },
  ],
  base: "/ghostcar/",
  build: {
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        // SceneStage3D loads lazily, keeping Three.js out of the initial bundle. Named
        // imports let Rollup tree-shake unused classes.
        manualChunks(id) {
          // Keep React in a predictable chunk for long-term caching
          if (id.includes("node_modules/react") || id.includes("node_modules/react-dom")) {
            return "react-vendor";
          }
        },
      },
    },
  },
});
