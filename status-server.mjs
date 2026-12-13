// Local development only. Bind loopback and forward bounded JSON to the same
// handler that a Fetch-based host can mount under /api/v1/status.
import { createServer } from "node:http";
import { Readable } from "node:stream";
import { statusAPI } from "./status-api.js";
createServer(
  { requestTimeout: 10000, headersTimeout: 5000 },
  async (req, res) => {
    try {
      const r = await statusAPI(
        new Request(new URL(req.url, "http://localhost:3198"), {
          method: req.method,
          headers: { "content-type": req.headers["content-type"] || "" },
          ...(req.method === "POST"
            ? { body: Readable.toWeb(req), duplex: "half" }
            : {}),
        }),
      );
      res.writeHead(r.status, Object.fromEntries(r.headers));
      res.end(Buffer.from(await r.arrayBuffer()));
    } catch {
      res.writeHead(400).end();
    }
  },
).listen(3198, "127.0.0.1", () =>
  console.log("Demo status API on http://127.0.0.1:3198/api/v1/status"),
);
