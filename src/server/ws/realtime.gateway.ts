// Real-time WebSocket hub mirroring ASP.NET Core SignalR Hub:
// Handles WebRTC video signaling, live lecture caption rooms, and presence events.
import type { Server } from 'http';
import { WebSocket, WebSocketServer } from 'ws';

interface ConnectedClient {
  ws: WebSocket;
  userId: string;
  displayName: string;
  roomCode: string;
}

const clients = new Map<WebSocket, ConnectedClient>();

function broadcastToRoom(roomCode: string, payload: unknown, exclude?: WebSocket) {
  const raw = JSON.stringify(payload);
  for (const [socket, meta] of clients.entries()) {
    if (meta.roomCode === roomCode && socket !== exclude && socket.readyState === WebSocket.OPEN) {
      socket.send(raw);
    }
  }
}

function sendPresence(roomCode: string) {
  const peers = Array.from(clients.values())
    .filter((c) => c.roomCode === roomCode)
    .map((c) => ({ userId: c.userId, displayName: c.displayName }));
  broadcastToRoom(roomCode, { type: 'presence:update', roomCode, peers });
}

export function attachRealtimeGateway(server: Server): WebSocketServer {
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    ws.on('message', (data) => {
      try {
        const msg = JSON.parse(String(data)) as Record<string, unknown>;
        const type = String(msg['type'] ?? '');

        if (type === 'room:join') {
          const roomCode = String(msg['roomCode'] ?? 'lobby').slice(0, 64);
          const userId = String(msg['userId'] ?? 'guest').slice(0, 64);
          const displayName = String(msg['displayName'] ?? 'Participant').slice(0, 80);
          clients.set(ws, { ws, userId, displayName, roomCode });
          ws.send(JSON.stringify({ type: 'room:joined', roomCode }));
          sendPresence(roomCode);
          return;
        }

        const sender = clients.get(ws);
        if (!sender) return;

        // Live lecture/social captions broadcast
        if (type === 'caption:line') {
          broadcastToRoom(sender.roomCode, {
            type: 'caption:line',
            roomCode: sender.roomCode,
            speaker: sender.displayName,
            text: String(msg['text'] ?? '').slice(0, 600),
            language: String(msg['language'] ?? 'en-US').slice(0, 20),
            at: new Date().toISOString(),
          });
          return;
        }

        // WebRTC SDP / ICE signaling relay
        if (
          type === 'rtc:offer' ||
          type === 'rtc:answer' ||
          type === 'rtc:ice' ||
          type === 'rtc:call-invite' ||
          type === 'rtc:call-accept' ||
          type === 'rtc:call-reject' ||
          type === 'rtc:call-end'
        ) {
          broadcastToRoom(
            sender.roomCode,
            {
              ...msg,
              fromUserId: sender.userId,
              fromName: sender.displayName,
            },
            ws,
          );
          return;
        }
      } catch (err) {
        console.error('WebSocket message error:', err);
      }
    });

    ws.on('close', () => {
      const meta = clients.get(ws);
      clients.delete(ws);
      if (meta) {
        sendPresence(meta.roomCode);
      }
    });
  });

  return wss;
}
