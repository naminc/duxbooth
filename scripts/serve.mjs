import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";

const root = path.resolve("out");
const types = {
  ".html": "text/html; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".xml": "application/xml",
};
const port = Number(process.env.DUXBOOTH_PORT ?? 3000);
createServer(async (request, response) => {
  try {
    const requestUrl = new URL(request.url ?? "/", "http://localhost");
    let file = path.resolve(
      root,
      "." + decodeURIComponent(requestUrl.pathname),
    );
    if (file !== root && !file.startsWith(root + path.sep)) {
      response.writeHead(400).end();
      return;
    }
    if ((await stat(file)).isDirectory()) {
      if (!requestUrl.pathname.endsWith("/")) {
        response
          .writeHead(308, {
            Location: requestUrl.pathname + "/" + requestUrl.search,
          })
          .end();
        return;
      }
      file = path.join(file, "index.html");
    }
    await stat(file);
    response.writeHead(200, {
      "Content-Type": types[path.extname(file)] ?? "application/octet-stream",
      "Cache-Control": "no-cache",
    });
    createReadStream(file).pipe(response);
  } catch {
    response.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
    createReadStream(path.join(root, "404.html"))
      .on("error", () => response.end("Page not found"))
      .pipe(response);
  }
}).listen(port, "127.0.0.1", () =>
  process.stdout.write(`Local http://127.0.0.1:${port}/\n`),
);
