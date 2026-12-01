// ENGINE_2D_0 network log: a local HTTP CONNECT proxy for Summer commands. Logs every tunnel (host, port, bytes up and
// down, start and end) as JSON lines and chains to the session's upstream proxy. Plain-HTTP proxy requests are logged
// and refused (the upstream takes CONNECT only). Contents are never read: TLS stays end to end.
import net from "node:net";
import http from "node:http";
import { appendFileSync } from "node:fs";

const [port = "39400", logFile = "netlog.jsonl"] = process.argv.slice(2);
const upstream = new URL(process.env.UPSTREAM_PROXY ?? "http://127.0.0.1:39303");
const log = (row) => appendFileSync(logFile, `${JSON.stringify({ t: new Date().toISOString(), ...row })}\n`);
const server = http.createServer((req, res) => { log({ kind: "plain-http", method: req.method, url: req.url }); res.writeHead(502); res.end("plain HTTP refused by the log proxy"); });
server.on("connect", (req, client, head) => {
  const target = req.url;
  const started = Date.now();
  let up = head.length, down = 0;
  const remote = net.connect(Number(upstream.port), upstream.hostname, () => {
    remote.write(`CONNECT ${target} HTTP/1.1\r\nHost: ${target}\r\n\r\n`);
  });
  let handshake = Buffer.alloc(0), open = false, status = null;
  remote.on("data", (chunk) => {
    if (open) { down += chunk.length; return; }
    handshake = Buffer.concat([handshake, chunk]);
    const end = handshake.indexOf("\r\n\r\n");
    if (end < 0) return;
    status = Number(/^HTTP\/1\.[01] (\d+)/.exec(handshake.toString("latin1"))?.[1] ?? 0);
    if (status !== 200) { client.end(`HTTP/1.1 ${status || 502} Upstream refused\r\n\r\n`); remote.destroy(); return; }
    open = true;
    client.write("HTTP/1.1 200 Connection Established\r\n\r\n");
    const rest = handshake.subarray(end + 4);
    if (rest.length) { down += rest.length; client.write(rest); }
    if (head.length) remote.write(head);
    client.on("data", (c) => { up += c.length; });
    client.pipe(remote); remote.pipe(client);
  });
  const done = () => { if (started) { log({ kind: "connect", target, status, upBytes: up, downBytes: down, ms: Date.now() - started }); } };
  let logged = false;
  const once = () => { if (!logged) { logged = true; done(); } };
  remote.on("close", once); client.on("close", once);
  remote.on("error", () => client.destroy()); client.on("error", () => remote.destroy());
});
server.listen(Number(port), "127.0.0.1", () => log({ kind: "start", port: Number(port), upstream: upstream.host }));
