import { WebSocketServer } from "ws";
import { createServer } from "http";

const PORT = process.env.PORT || 3001;
const rooms = new Map();
let totalConnections = 0;

const httpServer = createServer((req, res) => {
  // CORS headers for all responses
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.url === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        status: "ok",
        connections: totalConnections,
        rooms: rooms.size,
      }),
    );
    return;
  }
  res.writeHead(200);
  res.end("doodle server");
});

const wss = new WebSocketServer({ server: httpServer });

wss.on("connection", (ws, req) => {
  const url = new URL(req.url ?? "", "http://x");
  const room = (url.searchParams.get("room") || "LOCAL").trim().toUpperCase();

  if (!rooms.has(room)) rooms.set(room, new Set());
  const peers = rooms.get(room);
  peers.add(ws);
  totalConnections++;

  // Notify existing peers in the room that a new socket connected
  for (const client of peers) {
    if (client !== ws && client.readyState === 1) {
      client.send(JSON.stringify({ type: "peer:connected", room }));
    }
  }

  ws.on("message", (data) => {
    const text = data.toString();
    for (const client of peers) {
      try {
        if (client !== ws && client.readyState === 1) client.send(text);
      } catch {
        /* ignore */
      }
    }
  });

  ws.on("close", () => {
    peers.delete(ws);
    if (peers.size === 0) rooms.delete(room);
    totalConnections--;
  });
});

httpServer.listen(PORT, "0.0.0.0", () => {
  console.log(`Listening on port ${PORT}`);
});
