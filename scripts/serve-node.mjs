// Zero-dependency Node 24+ runner for src/index.ts (Cloudflare Worker Fetch API).
// Supports Streamable HTTP (default, PORT=8080) and --stdio for container/local MCP runners (e.g. Glama).
import http from "node:http";
import readline from "node:readline";
import worker from "../src/index.ts";

if (process.argv.includes("--stdio")) {
  const rl = readline.createInterface({ input: process.stdin, terminal: false });
  rl.on("line", async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const req = new Request("http://localhost/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: trimmed,
      });
      const res = await worker.fetch(req);
      if (res.status === 202) return; // JSON-RPC notification
      const text = await res.text();
      if (text) process.stdout.write(text + "\n");
    } catch (err) {
      process.stdout.write(
        JSON.stringify({
          jsonrpc: "2.0",
          id: null,
          error: { code: -32603, message: String(err) },
        }) + "\n"
      );
    }
  });
} else {
  const port = Number(process.env.PORT || 8080);
  const host = process.env.HOST || "0.0.0.0";
  const server = http.createServer(async (req, res) => {
    try {
      const url = `http://${req.headers.host || `localhost:${port}`}${req.url || "/"}`;
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const body = chunks.length > 0 && req.method !== "GET" && req.method !== "HEAD"
        ? Buffer.concat(chunks)
        : undefined;
      const webReq = new Request(url, {
        method: req.method,
        headers: req.headers,
        body,
      });
      const webRes = await worker.fetch(webReq);
      res.writeHead(webRes.status, Object.fromEntries(webRes.headers.entries()));
      const buf = Buffer.from(await webRes.arrayBuffer());
      res.end(buf);
    } catch (err) {
      res.writeHead(500, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: String(err) }));
    }
  });
  server.listen(port, host, () => {
    console.error(`web-design-styles-mcp listening on http://${host}:${port}/mcp`);
  });
}
