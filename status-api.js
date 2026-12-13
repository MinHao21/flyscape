// Fetch-compatible, read-only demo handler. No account, third party or secret.
import { lookup } from "./flight-status.js";
function reply(status, data) {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
export async function statusAPI(request) {
  if (new URL(request.url).pathname !== "/api/v1/status")
    return reply(404, { error: "not_found" });
  if (request.method !== "POST") return reply(405, { error: "post_required" });
  if (
    !/^application\/json(\s*;|$)/i.test(
      request.headers.get("content-type") || "",
    )
  )
    return reply(415, { error: "json_required" });
  const reader = request.body?.getReader();
  if (!reader) return reply(400, { error: "missing_body" });
  const buf = new Uint8Array(512);
  let n = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (n + value.length > buf.length)
        return reply(413, { error: "too_large" });
      buf.set(value, n);
      n += value.length;
    }
    const query = JSON.parse(
      new TextDecoder("utf8", { fatal: true }).decode(buf.subarray(0, n)),
    );
    return reply(200, { source: "demo", matches: lookup(query) });
  } catch {
    return reply(400, { error: "invalid_search" });
  } finally {
    await reader.cancel().catch(() => {});
  }
}
export default { fetch: statusAPI };
