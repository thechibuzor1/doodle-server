import { WebSocketServer } from 'ws';
import { createServer } from 'http';

const PORT = process.env.PORT || 3001;

const httpServer = createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok', connections: totalConnections }));
    return;
  }
  res.writeHead(200);
  res.end('doodle server');
});

const wss = new WebSocketServer({ server: httpServer });
const rooms = new Map();
let totalConnections = 0;

wss.on('connection', (ws, req) => {
  const url = new URL(req.url ?? '', 'http://x');
  const room = url.searchParams.get('room') || 'local';

  if (!rooms.has(room)) rooms.set(room, new Set());
  rooms.get(room).add(ws);
  totalConnections++;

  ws.on('message', (data) => {
    for (const client of rooms.get(room)) {
      if (client !== ws && client.readyState === 1) {
        client.send(data.toString());
      }
    }
  });

  ws.on('close', () => {
    rooms.get(room)?.delete(ws);
    if (rooms.get(room)?.size === 0) rooms.delete(room);
    totalConnections--;
  });
});

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`Listening on port ${PORT}`);
});