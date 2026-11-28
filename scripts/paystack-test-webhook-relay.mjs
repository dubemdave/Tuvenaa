import { createServer } from "node:http";

const webhookPath = "/api/paystack/webhook";
const webhookOrigin = "http://127.0.0.1:3000";
const port = 3098;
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
