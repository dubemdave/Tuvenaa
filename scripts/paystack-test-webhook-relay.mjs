import { createServer } from "node:http";

const webhookPath = "/api/paystack/webhook";
const previewOrigin = process.env.TUVENAA_TEST_WEBHOOK_PREVIEW_ORIGIN?.trim();
const previewBypass = process.env.TUVENAA_VERCEL_WEBHOOK_BYPASS_SECRET?.trim();
let webhookOrigin = "http://127.0.0.1:3000";
if (previewOrigin || previewBypass) {
  if (!previewOrigin || !URL.canParse(previewOrigin) || !/^[\w-]{16,256}$/.test(previewBypass ?? "")) {
    throw new Error("Provide an exact HTTPS Preview origin and a valid Vercel automation bypass secret.");
  }
  const url = new URL(previewOrigin);
  if (url.protocol !== "https:" || url.origin !== previewOrigin) throw new Error("Configure the Preview HTTPS origin without a path or query.");
  webhookOrigin = url.origin;
}
const port = Number(process.env.TUVENAA_TEST_WEBHOOK_RELAY_PORT ?? 3098);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error("Choose a relay port between 1024 and 65535.");
const maxBytes = 256 * 1024;

function reply(response, status) {
  response.writeHead(status, { "Cache-Control": "no-store", "Content-Length": "0" });
  response.end();
}

const server = createServer({ requestTimeout: 10_000 }, async (request, response) => {
  if (request.url !== webhookPath) return reply(response, 404);
  if (request.method !== "POST") return reply(response, 405);
  if (Number(request.headers["content-length"]) > maxBytes) return reply(response, 413);

  const chunks = [];
  let size = 0;
  try {
    for await (const chunk of request) {
      size += chunk.length;
      if (size > maxBytes) return reply(response, 413);
      chunks.push(chunk);
    }

    const headers = new Headers();
    for (const name of ["content-type", "paystack-signature", "x-paystack-signature"]) {
      const value = request.headers[name];
      if (typeof value === "string") headers.set(name, value);
    }
    if (previewBypass) headers.set("x-vercel-protection-bypass", previewBypass);
    const upstream = await fetch(webhookOrigin + webhookPath, {
      method: "POST",
      headers,
      body: Buffer.concat(chunks, size),
      redirect: "manual",
      signal: AbortSignal.timeout(24_000),
    });
    if (upstream.body) await upstream.body.cancel();
    reply(response, [200, 400, 401, 413].includes(upstream.status) ? upstream.status : 503);
  } catch {
    reply(response, 503);
  }
});

server.listen(port, "127.0.0.1", () => console.log(`Paystack test webhook relay listening on 127.0.0.1:${port}`));
