import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, type WebSocket } from 'ws';
import { HeartsRoomManager } from './server/roomManager.ts';
import type { ClientMessage, ServerMessage } from './src/shared/hearts.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 4317;
const IS_PROD = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.use(express.json());

  const roomManager = new HeartsRoomManager();

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/rooms', (_req, res) => {
    res.json({ rooms: roomManager.getPublicRooms() });
  });

  if (IS_PROD) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  const sendSafe = (ws: WebSocket, payload: ServerMessage) => {
    if (ws.readyState === 1) {
      ws.send(JSON.stringify(payload));
    }
  };

  wss.on('connection', (ws: WebSocket) => {
    ws.on('message', (raw) => {
      let msg: ClientMessage;
      try {
        msg = JSON.parse(raw.toString()) as ClientMessage;
      } catch {
        sendSafe(ws, { type: 'error', message: 'Invalid message format.' });
        return;
      }

      switch (msg.type) {
        case 'create_room':
          roomManager.createRoom(
            ws,
            msg.playerId,
            msg.name,
            msg.targetScore,
            msg.isPublic,
            Boolean(msg.quickSolo)
          );
          break;
        case 'join_room':
          roomManager.joinRoom(ws, msg.roomCode, msg.playerId, msg.name);
          break;
        case 'leave_room':
          roomManager.leaveRoom(ws);
          break;
        case 'start_game':
          roomManager.startGame(ws);
          break;
        case 'submit_pass':
          roomManager.submitPass(ws, msg.cardIds);
          break;
        case 'play_card':
          roomManager.playCard(ws, msg.cardId);
          break;
        case 'next_round':
          roomManager.nextRound(ws);
          break;
        case 'play_again':
          roomManager.playAgain(ws);
          break;
        case 'send_reaction':
          roomManager.sendReaction(ws, msg.text);
          break;
        case 'list_rooms':
          sendSafe(ws, { type: 'rooms', rooms: roomManager.getPublicRooms() });
          break;
      }
    });

    ws.on('close', () => {
      roomManager.handleDisconnect(ws);
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Hearts Club server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Hearts Club server:', err);
  process.exit(1);
});
