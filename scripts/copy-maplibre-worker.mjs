// Copies MapLibre's self-contained worker into public/ so Vite serves it untouched.
// (maplibre v6 resolves its worker next to its own file, which breaks under Vite.)
import { copyFileSync, mkdirSync } from "node:fs";

mkdirSync("public", { recursive: true });
copyFileSync("node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs", "public/maplibre-gl-worker.mjs");
console.log("[copy-maplibre-worker] public/maplibre-gl-worker.mjs");
