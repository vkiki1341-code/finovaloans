import server from "../dist/server/index.js";
import { readFileSync } from "fs";
import { join } from "path";
import { extname } from "path";
import { fileURLToPath } from "url";
import { IncomingMessage, ServerResponse } from "http";

const __dirname = fileURLToPath(new URL(".", import.meta.url));

const mimeTypes: Record<string, string> = {
  ".css": "text/css",
  ".js": "application/javascript",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".gif": "image/gif",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const pathname = new URL(req.url, `https://${req.headers.host}`).pathname;

  // Serve static assets from dist/client for build output and public files.
  if (pathname.startsWith("/assets/") || pathname.includes(".")) {
    const normalizedPath =
      pathname === "/favicon.ico"
        ? "favicon.svg"
        : pathname.startsWith("/assets/")
          ? pathname
          : pathname.replace(/^\//, "");
    const assetPath = join(__dirname, "../dist/client", normalizedPath);
    try {
      const content = readFileSync(assetPath);
      const ext = extname(assetPath);
      const contentType = mimeTypes[ext] || "application/octet-stream";
      res.setHeader("Content-Type", contentType);
      res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      res.end(content);
      return;
    } catch (err) {
      console.error(`Asset not found: ${assetPath}`, err);
      res.statusCode = 404;
      res.end("Not Found");
      return;
    }
  }

  const host = req.headers.host ?? "localhost";
  const url = new URL(req.url ?? "/", `https://${host}`);

  async function readRequestBody(request: IncomingMessage): Promise<Uint8Array | null> {
    const chunks: Uint8Array[] = [];
    for await (const chunk of request) {
      if (typeof chunk === "string") {
        chunks.push(Buffer.from(chunk));
      } else {
        chunks.push(Buffer.from(chunk));
      }
    }
    return chunks.length ? Buffer.concat(chunks) : null;
  }

  const requestInit: RequestInit = {
    method: req.method,
    headers: req.headers as HeadersInit,
  };

  if (req.method !== "GET" && req.method !== "HEAD") {
    requestInit.body = await readRequestBody(req);
  }

  const request = new Request(url.toString(), requestInit);

  let response: Response;
  try {
    response = await server.fetch(request, {}, {});
  } catch (error) {
    console.error("Server fetch failure:", error);
    res.statusCode = 500;
    res.setHeader("content-type", "application/json; charset=utf-8");
    res.end(JSON.stringify({ error: "Internal server error" }));
    return;
  }

  res.statusCode = response.status;
  response.headers.forEach((value, key) => {
    res.setHeader(key, value);
  });

  const body = await response.arrayBuffer();
  if (body.byteLength > 0) {
    res.end(Buffer.from(body));
  } else {
    res.end();
  }
}
