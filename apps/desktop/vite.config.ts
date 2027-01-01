import path from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { READER_CONTENT_SECURITY_POLICY, READER_SNAPSHOT_CONTENT_SECURITY_POLICY } from "./src/security/reader-policy";
import { shellContentSecurityPolicy } from "./src/security/shell-policy";
import { electrobunViteAliases } from "./.hutch/devkit/api/config/electrobun-vite";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const readerEntry = path.resolve(__dirname, "src/mainview/reader.html");
const readerSnapshotEntry = path.resolve(__dirname, "src/mainview/reader-snapshot.html");
// Use the same pure entity table for editor hints and Markdown workers.
const entityDecoder = createRequire(
  createRequire(import.meta.url).resolve("mdast-util-from-markdown")
).resolve("decode-named-character-reference");

export default defineConfig({
  worker: {
    plugins: () => [
      {
        name: "worker-pure-character-decoder",
        enforce: "pre",
        // This dependency's browser export requires document. Its public default
        // export is the same pure table implementation as its worker export.
        resolveId(id) {
          if (id === "decode-named-character-reference") return entityDecoder;
        },
      },
    ],
  },
  plugins: [
    react(),
    {
      name: "desktop-content-security-policy",
      transformIndexHtml: {
        order: "post",
        handler(html, context) {
          const hashes = [
            ...html.matchAll(
              /<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g
            ),
          ].map(
            (match) =>
              `'sha256-${createHash("sha256").update(match[1]).digest("base64")}'`
          );
          const filename = path.resolve(context.filename);
          const policy = filename === readerSnapshotEntry
            ? READER_SNAPSHOT_CONTENT_SECURITY_POLICY
            : filename === readerEntry
              ? READER_CONTENT_SECURITY_POLICY
              : shellContentSecurityPolicy(hashes, Boolean(context.server));
          return html.replace(
            '<meta charset="UTF-8" />',
            `<meta charset="UTF-8" /><meta http-equiv="Content-Security-Policy" content="${policy}" />`
          );
        },
      },
    },
  ],
  root: "src/mainview",
  resolve: {
    alias: [
      { find: "decode-named-character-reference", replacement: entityDecoder },
      { find: "@", replacement: path.resolve(__dirname, "src") },
      ...electrobunViteAliases(path.resolve(__dirname, ".hutch/devkit")),
    ],
    // react/react-dom are deduped so the shared `@agentic-markdown/ui` package and the
    // app resolve the same React copy (else hooks throw "invalid hook call").
    dedupe: ["react", "react-dom"],
  },
  build: {
    outDir: "../../dist",
    emptyOutDir: true,
    // Keep warnings focused on genuinely new bloat rather than known,
    // intentionally split chunks.
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      input: {
        index: path.resolve(__dirname, "src/mainview/index.html"),
        reader: readerEntry,
        readerSnapshot: readerSnapshotEntry,
      },
      output: {
        // Split the stable, heavy vendor libraries out of the app chunk. They
        // change far less often than app code, so isolating them means an
        // app-code update ships a small delta for the auto-updating desktop
        // shell, and the browser can parse the chunks in parallel on startup.
        manualChunks(id) {
          if (
            /[\\/]node_modules[\\/](\.bun[\\/])?(react|react-dom|scheduler)[@\\/]/.test(
              id
            )
          ) {
            return "react-vendor";
          }
          if (/[\\/](radix-ui|@radix-ui|@base-ui|@floating-ui)[\\/]/.test(id)) {
            return "ui-vendor";
          }
        },
      },
    },
  },
  server: {
    port: 5173,
    strictPort: true,
  },
});
