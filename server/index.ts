import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { inputSchema, demoCarousel } from "../src/domain.ts";
import { z } from "zod";
import { generateCarousel, generateImage } from "./gemini.ts";
export function apiGate(
  method: string,
  host: string | undefined,
  origin: string | undefined,
  port: number,
) {
  if (host !== `localhost:${port}` && host !== `127.0.0.1:${port}`)
    return false;
  return method === "GET" || origin === `http://${host}`;
}
export async function start(port = Number(process.env.PORT || 4173)) {
  if (!Number.isInteger(port) || port < 1024 || port > 65535)
    throw new Error("Invalid local port.");
  const production = process.argv.includes("--production");
  const vite = production
    ? null
    : await (
        await import("vite")
      ).createServer({
        server: { middlewareMode: true, hmr: false },
        appType: "spa",
      });
  let busy = false;
  let lastCall = 0;
  const root = resolve("dist");
  const server = createServer(async (req, res) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("X-Frame-Options", "DENY");
    const json = (status: number, value: unknown) => {
      res.writeHead(status, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      res.end(JSON.stringify(value));
    };
    try {
      if (
        !apiGate(req.method || "", req.headers.host, req.headers.origin, port)
      )
        return json(403, { error: "Local same-origin requests only." });
      const path = new URL(req.url || "/", "http://localhost").pathname;
      if (path === "/api/status" && req.method === "GET")
        return json(200, {
          live: Boolean(process.env.GEMINI_API_KEY),
          instagram:
            "Server-side library; not connected in this public edition.",
        });
      if (path.startsWith("/api/")) {
        if (req.method !== "POST")
          return json(405, { error: "POST required." });
        if (!["/api/generate", "/api/image"].includes(path))
          return json(404, { error: "Unknown endpoint." });
        if (!req.headers["content-type"]?.startsWith("application/json"))
          return json(415, { error: "JSON required." });
        if (busy || Date.now() - lastCall < 1500)
          return json(429, { error: "Please wait before the next request." });
        busy = true;
        lastCall = Date.now();
        try {
          const chunks: Buffer[] = [];
          let bytes = 0;
          for await (const chunk of req) {
            bytes += chunk.length;
            if (bytes > 16_384) {
              json(413, { error: "Request too large." });
              req.destroy();
              return;
            }
            chunks.push(chunk);
          }
          const raw = JSON.parse(Buffer.concat(chunks).toString("utf8"));
          if (path === "/api/generate") {
            const input = inputSchema.parse(raw);
            return json(
              200,
              process.env.GEMINI_API_KEY
                ? await generateCarousel(input)
                : demoCarousel(input),
            );
          }
          if (!process.env.GEMINI_API_KEY)
            return json(409, {
              error: "Image generation needs your own server-side Gemini key.",
            });
          const { prompt } = z
            .object({ prompt: z.string().min(3).max(1500) })
            .parse(raw);
          return json(200, await generateImage(prompt));
        } finally {
          busy = false;
        }
      }
      if (vite) return vite.middlewares(req, res);
      const file = resolve(root, "." + decodeURIComponent(path));
      if (!file.startsWith(root + sep) && file !== root)
        return json(404, { error: "Not found." });
      const target = path === "/" ? resolve(root, "index.html") : file;
      const types: Record<string, string> = {
        ".html": "text/html",
        ".js": "text/javascript",
        ".css": "text/css",
        ".svg": "image/svg+xml",
        ".png": "image/png",
        ".webp": "image/webp",
        ".jpg": "image/jpeg",
      };
      if (!types[extname(target)]) return json(404, { error: "Not found." });
      try {
        res.setHeader("Content-Type", types[extname(target)]);
        res.end(await readFile(target));
      } catch {
        json(404, { error: "Not found." });
      }
    } catch (err) {
      if (res.writableEnded) return;
      if (err instanceof z.ZodError || err instanceof SyntaxError)
        return json(400, { error: "Invalid request or generated response." });
      // Provider payloads, URLs, tokens and arbitrary exceptions are never returned or logged.
      return json(502, {
        error:
          "Request failed. Check server-side configuration, model access and quota.",
      });
    }
  });
  server.requestTimeout = 180_000;
  server.headersTimeout = 15_000;
  server.listen(port, "127.0.0.1", () =>
    console.log(`PostPilot: http://127.0.0.1:${port}`),
  );
  server.on("close", () => void vite?.close());
  return server;
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
)
  await start();
