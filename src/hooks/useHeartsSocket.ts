import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ClientGameState,
  ClientMessage,
  PublicRoomSummary,
  ServerMessage,
} from '../shared/hearts';

const PLAYER_ID_KEY = 'hearts_club_player_id';
const PLAYER_NAME_KEY = 'hearts_club_player_name';
const ACTIVE_ROOM_KEY = 'hearts_club_active_room';

function getOrCreatePlayerId(): string {
  try {
    const existing = localStorage.getItem(PLAYER_ID_KEY);
    if (existing) return existing;
    const next = `p_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
    localStorage.setItem(PLAYER_ID_KEY, next);
    return next;
  } catch {
    return `p_${Math.random().toString(36).slice(2, 10)}`;
  }
}

function getSavedName(): string {
  try {
    return localStorage.getItem(PLAYER_NAME_KEY) || '';
  } catch {
    return '';
  }
}

function getRoomFromUrl(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('room')?.trim().toUpperCase();
    return code && code.length >= 3 && code.length <= 6 ? code : null;
  } catch {
    return null;
  }
}

export function useHeartsSocket() {
  const [playerId] = useState<string>(() => getOrCreatePlayerId());
  const [playerName, setPlayerNameState] = useState<string>(() => getSavedName());
  const [connectionState, setConnectionState] = useState<
    'connecting' | 'connected' | 'reconnecting'
  >('connecting');
  const [gameState, setGameState] = useState<ClientGameState | null>(null);
  const [publicRooms, setPublicRooms] = useState<PublicRoomSummary[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [inviteCodeFromUrl] = useState<string | null>(() => getRoomFromUrl());

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectAttemptRef = useRef(0);
  const pendingQueueRef = useRef<ClientMessage[]>([]);
  const currentRoomRef = useRef<string | null>(null);
  const playerNameRef = useRef(playerName);

  useEffect(() => {
    playerNameRef.current = playerName;
  }, [playerName]);

  const setPlayerName = useCallback((nextName: string) => {
    setPlayerNameState(nextName);
    try {
      localStorage.setItem(PLAYER_NAME_KEY, nextName);
    } catch {
      // ignore
    }
  }, []);

  const clearError = useCallback(() => setErrorMessage(null), []);

  const send = useCallback((msg: ClientMessage) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    } else {
      pendingQueueRef.current.push(msg);
    }
  }, []);

  const syncUrlRoom = useCallback((roomCode: string | null) => {
    try {
      const url = new URL(window.location.href);
      if (roomCode) {
        url.searchParams.set('room', roomCode);
        localStorage.setItem(ACTIVE_ROOM_KEY, roomCode);
      } else {
        url.searchParams.delete('room');
        localStorage.removeItem(ACTIVE_ROOM_KEY);
      }
      window.history.replaceState({}, '', url.toString());
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    let disposed = false;

    const connect = () => {
      if (disposed) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${protocol}//${window.location.host}/ws`;

      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => {
        if (disposed) return;
        reconnectAttemptRef.current = 0;
        setConnectionState('connected');

        // Rejoin active room on reconnect if applicable
        if (currentRoomRef.current) {
          ws.send(
            JSON.stringify({
              type: 'join_room',
              roomCode: currentRoomRef.current,
              playerId,
              name: playerNameRef.current || 'Player',
            } satisfies ClientMessage)
          );
        } else {
          ws.send(JSON.stringify({ type: 'list_rooms' } satisfies ClientMessage));
        }

        // Flush queued commands
        if (pendingQueueRef.current.length > 0) {
          const queued = [...pendingQueueRef.current];
          pendingQueueRef.current = [];
          for (const msg of queued) {
            ws.send(JSON.stringify(msg));
          }
        }
      };

      ws.onmessage = (event) => {
        if (disposed) return;
        let data: ServerMessage;
        try {
          data = JSON.parse(event.data as string) as ServerMessage;
        } catch {
          return;
        }

        switch (data.type) {
          case 'state':
            currentRoomRef.current = data.state.roomCode;
            setGameState(data.state);
            setErrorMessage(null);
            syncUrlRoom(data.state.roomCode);
            break;
          case 'rooms':
            setPublicRooms(data.rooms);
            break;
          case 'left_room':
            currentRoomRef.current = null;
            setGameState(null);
            syncUrlRoom(null);
            ws.send(JSON.stringify({ type: 'list_rooms' } satisfies ClientMessage));
            break;
          case 'error':
            setErrorMessage(data.message);
            break;
        }
      };

      ws.onclose = () => {
        if (disposed) return;
        setConnectionState('reconnecting');
        const delay = Math.min(5000, 700 * 2 ** reconnectAttemptRef.current);
        reconnectAttemptRef.current += 1;
        reconnectTimerRef.current = setTimeout(connect, delay);
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    connect();

    return () => {
      disposed = true;
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [playerId, syncUrlRoom]);

  const refreshRooms = useCallback(() => {
    send({ type: 'list_rooms' });
  }, [send]);

  const createRoom = useCallback(
    (name: string, targetScore: number, isPublic: boolean, quickSolo = false) => {
      const cleaned = name.trim() || 'Player';
      setPlayerName(cleaned);
      setErrorMessage(null);
      send({
        type: 'create_room',
        playerId,
        name: cleaned,
        targetScore,
        isPublic,
        quickSolo,
      });
    },
    [playerId, send, setPlayerName]
  );

  const joinRoom = useCallback(
    (roomCode: string, name: string) => {
      const cleaned = name.trim() || 'Player';
      setPlayerName(cleaned);
      setErrorMessage(null);
      send({
        type: 'join_room',
        roomCode: roomCode.trim().toUpperCase(),
        playerId,
        name: cleaned,
      });
    },
    [playerId, send, setPlayerName]
  );

  const leaveRoom = useCallback(() => {
    currentRoomRef.current = null;
    syncUrlRoom(null);
    send({ type: 'leave_room' });
    setGameState(null);
  }, [send, syncUrlRoom]);

  const startGame = useCallback(() => {
    send({ type: 'start_game' });
  }, [send]);

  const submitPass = useCallback(
    (cardIds: string[]) => {
      send({ type: 'submit_pass', cardIds });
    },
    [send]
  );

  const playCard = useCallback(
    (cardId: string) => {
      send({ type: 'play_card', cardId });
    },
    [send]
  );

  const nextRound = useCallback(() => {
    send({ type: 'next_round' });
  }, [send]);

  const playAgain = useCallback(() => {
    send({ type: 'play_again' });
  }, [send]);

  const sendReaction = useCallback(
    (text: string) => {
      send({ type: 'send_reaction', text });
    },
    [send]
  );

  return {
    playerId,
    playerName,
    setPlayerName,
    connectionState,
    gameState,
    publicRooms,
    errorMessage,
    clearError,
    inviteCodeFromUrl,
    refreshRooms,
    createRoom,
    joinRoom,
    leaveRoom,
    startGame,
    submitPass,
    playCard,
    nextRound,
    playAgain,
    sendReaction,
  };
}
