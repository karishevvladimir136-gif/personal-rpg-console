#!/usr/bin/env python3
"""ENGINE_2D_0 Part B: the network log for every Summer command.

A tiny HTTP/CONNECT proxy on 127.0.0.1:<port> that forwards to the upstream proxy
(UPSTREAM, default $HTTPS_PROXY captured at start) and writes one JSON line per
connection: when, which command label, the target host:port, bytes sent up and down,
seconds open. It reads no payloads (TLS stays end to end); it records only who was
talked to and how much. Run each Summer command with HTTPS_PROXY/HTTP_PROXY pointed
here (and under strace for anything that bypasses the proxy).

  python3 -I scripts/engine/netlog-proxy.py <port> <log.jsonl> [upstream host:port]
The label of the current command is read from <log.jsonl>.label at each connection.
"""
import asyncio, json, os, sys, time

PORT = int(sys.argv[1])
LOG = sys.argv[2]
UP = (sys.argv[3] if len(sys.argv) > 3 else os.environ.get("HTTPS_PROXY", "http://127.0.0.1:43457").split("://")[-1]).rstrip("/")
UP_HOST, UP_PORT = UP.rsplit(":", 1)


def label():
    try:
        with open(LOG + ".label") as f:
            return f.read().strip()
    except OSError:
        return ""


def write(row):
    with open(LOG, "a") as f:
        f.write(json.dumps(row) + "\n")


async def pipe(reader, writer, counter, key):
    try:
        while True:
            data = await reader.read(65536)
            if not data:
                break
            counter[key] += len(data)
            writer.write(data)
            await writer.drain()
    except (ConnectionError, asyncio.CancelledError):
        pass
    finally:
        try:
            writer.close()
        except Exception:
            pass


async def handle(client_reader, client_writer):
    started = time.time()
    head = b""
    while b"\r\n\r\n" not in head and len(head) < 65536:
        chunk = await client_reader.read(4096)
        if not chunk:
            client_writer.close()
            return
        head += chunk
    first = head.split(b"\r\n", 1)[0].decode("latin-1")
    method, target = (first.split(" ") + ["", ""])[:2]
    if method == "CONNECT":
        host = target
    else:  # plain http: absolute URI
        rest = target.split("://", 1)[-1]
        host = rest.split("/", 1)[0]
        if ":" not in host:
            host += ":80"
    row = {"t": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(started)), "cmd": label(), "method": method, "host": host, "up": 0, "down": 0}
    try:
        up_reader, up_writer = await asyncio.open_connection(UP_HOST, int(UP_PORT))
    except OSError as error:
        row["error"] = str(error)
        write(row)
        client_writer.close()
        return
    up_writer.write(head)  # the upstream proxy answers the CONNECT itself
    await up_writer.drain()
    counter = {"up": len(head), "down": 0}
    await asyncio.gather(pipe(client_reader, up_writer, counter, "up"), pipe(up_reader, client_writer, counter, "down"))
    row.update(up=counter["up"], down=counter["down"], seconds=round(time.time() - started, 2))
    write(row)


async def main():
    server = await asyncio.start_server(handle, "127.0.0.1", PORT)
    async with server:
        await server.serve_forever()


asyncio.run(main())
