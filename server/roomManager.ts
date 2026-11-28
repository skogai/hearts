import type { WebSocket } from 'ws';
import {
  type Card,
  type ClientGameState,
  type GamePhase,
  type PassDirection,
  type PlayerReaction,
  type PublicRoomSummary,
  type RoundHistoryEntry,
  type SeatView,
  type ServerMessage,
  type TrickPlay,
  cardPoints,
  createDeck,
  evaluateTrickWinner,
  formatRank,
  getLegalCards,
  getPassDirection,
  getPassTargetSeat,
  isQueenOfSpades,
  shuffleDeck,
  sortHand,
  suitLabel,
  suitSymbol,
} from '../src/shared/hearts.ts';

interface InternalSeat {
  seatIndex: number;
  playerId: string | null;
  name: string;
  isBot: boolean;
  isConnected: boolean;
  isHost: boolean;
  hand: Card[];
  handPoints: number;
  totalScore: number;
  tricksWon: number;
  pendingPassIds: string[];
  receivedCardIds: string[];
  lastReaction: PlayerReaction | null;
  socket: WebSocket | null;
}

interface InternalRoom {
  roomCode: string;
  targetScore: number;
  isPublic: boolean;
  phase: GamePhase;
  roundNumber: number;
  trickNumber: number;
  passDirection: PassDirection;
  heartsBroken: boolean;
  currentTurnSeat: number | null;
  leadSeat: number | null;
  currentTrick: TrickPlay[];
  lastTrickWinner: number | null;
  lastTrickPoints: number;
  seats: [InternalSeat, InternalSeat, InternalSeat, InternalSeat];
  roundHistory: RoundHistoryEntry[];
  winners: number[];
  statusMessage: string;
  lastEventType: ClientGameState['lastEventType'];
  lastEventSeq: number;
  createdAt: number;
  lastActivityAt: number;
  timers: Set<ReturnType<typeof setTimeout>>;
}

const BOT_NAMES = ['Clara', 'Arthur', 'Elena', 'Julian', 'Margo', 'Theo'];
const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function sanitizeName(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 18);
  return cleaned.length > 0 ? cleaned : 'Player';
}

function generateRoomCode(existing: Set<string>): string {
  for (let attempt = 0; attempt < 40; attempt++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += ROOM_ALPHABET[Math.floor(Math.random() * ROOM_ALPHABET.length)];
    }
    if (!existing.has(code)) return code;
  }
  return `H${Math.floor(100 + Math.random() * 900)}`;
}

function createEmptySeat(seatIndex: number): InternalSeat {
  return {
    seatIndex,
    playerId: null,
    name: `Open Seat ${seatIndex + 1}`,
    isBot: false,
    isConnected: false,
    isHost: false,
    hand: [],
    handPoints: 0,
    totalScore: 0,
    tricksWon: 0,
    pendingPassIds: [],
    receivedCardIds: [],
    lastReaction: null,
    socket: null,
  };
}

function pickBotName(usedNames: Set<string>): string {
  for (const name of BOT_NAMES) {
    if (!usedNames.has(name.toLowerCase())) {
      usedNames.add(name.toLowerCase());
      return name;
    }
  }
  return `Bot ${Math.floor(1 + Math.random() * 9)}`;
}

function chooseBotPassCards(hand: Card[]): string[] {
  const spadeCount = hand.filter((c) => c.suit === 'spades').length;
  const suitCounts: Record<string, number> = {
    clubs: 0,
    diamonds: 0,
    spades: 0,
    hearts: 0,
  };
  for (const c of hand) {
    suitCounts[c.suit]++;
  }

  const scored = hand.map((card) => {
    let danger = card.rank;

    if (isQueenOfSpades(card)) {
      danger += spadeCount <= 3 ? 95 : 42;
    } else if (card.suit === 'spades' && card.rank >= 13) {
      danger += spadeCount <= 4 ? 70 : 28;
    } else if (card.suit === 'hearts') {
      danger += card.rank >= 10 ? 34 : 8;
    } else if (card.suit === 'clubs' && card.rank === 2) {
      // Keep 2 of clubs out of dangerous high dumps unless needed
      danger -= 12;
    } else {
      // Favor creating a void in short minor suits
      if (suitCounts[card.suit] <= 2 && card.rank >= 8) {
        danger += 22;
      }
    }

    return { card, danger };
  });

  scored.sort((a, b) => b.danger - a.danger);
  return scored.slice(0, 3).map((item) => item.card.id);
}

function chooseBotPlayCard(
  hand: Card[],
  legalCards: Card[],
  currentTrick: TrickPlay[],
  heartsBroken: boolean,
  trickNumber: number
): Card {
  if (legalCards.length === 1) return legalCards[0];

  // Leading a trick
  if (currentTrick.length === 0) {
    const safeNonSpades = legalCards.filter(
      (c) => c.suit !== 'hearts' && !(c.suit === 'spades' && c.rank >= 12)
    );
    const pool = safeNonSpades.length > 0 ? safeNonSpades : legalCards;
    // Prefer low cards (and low spades to flush out Q♠ safely)
    const sorted = [...pool].sort((a, b) => {
      const aSpadeBonus = a.suit === 'spades' && a.rank < 12 ? -2 : 0;
      const bSpadeBonus = b.suit === 'spades' && b.rank < 12 ? -2 : 0;
      const aHeartPenalty = a.suit === 'hearts' ? 4 : 0;
      const bHeartPenalty = b.suit === 'hearts' ? 4 : 0;
      return a.rank + aSpadeBonus + aHeartPenalty - (b.rank + bSpadeBonus + bHeartPenalty);
    });
    return sorted[0];
  }

  const leadSuit = currentTrick[0].card.suit;
  const followingSuit = legalCards[0].suit === leadSuit;

  if (followingSuit) {
    let highestLeadRank = 0;
    let trickHasPoints = false;
    for (const play of currentTrick) {
      if (play.card.suit === leadSuit && play.card.rank > highestLeadRank) {
        highestLeadRank = play.card.rank;
      }
      if (cardPoints(play.card) > 0) {
        trickHasPoints = true;
      }
    }

    const sortedAsc = [...legalCards].sort((a, b) => a.rank - b.rank);
    const duckingCards = sortedAsc.filter((c) => c.rank < highestLeadRank);

    // Trick 1 has zero points: dump highest card in suit safely
    if (trickNumber === 1) {
      return sortedAsc[sortedAsc.length - 1];
    }

    // Last to play on a zero-point trick: safely dump highest non-Q♠ card
    if (currentTrick.length === 3 && !trickHasPoints) {
      const withoutQS = sortedAsc.filter((c) => !isQueenOfSpades(c));
      if (withoutQS.length > 0) {
        return withoutQS[withoutQS.length - 1];
      }
    }

    // Otherwise try to duck with the highest card still below the current winner
    if (duckingCards.length > 0) {
      return duckingCards[duckingCards.length - 1];
    }

    // Forced to overtake: avoid playing Q♠ onto a spade lead if another spade wins
    if (leadSuit === 'spades') {
      const nonQS = sortedAsc.filter((c) => !isQueenOfSpades(c));
      if (nonQS.length > 0) {
        return currentTrick.length === 3 ? nonQS[nonQS.length - 1] : nonQS[0];
      }
    }

    // Play lowest winning card (or highest if 4th seat so we shed danger)
    return currentTrick.length === 3
      ? sortedAsc[sortedAsc.length - 1]
      : sortedAsc[0];
  }

  // Void in lead suit — sloughing time!
  const queenOfSpades = legalCards.find((c) => isQueenOfSpades(c));
  if (queenOfSpades) return queenOfSpades;

  const highSpades = legalCards
    .filter((c) => c.suit === 'spades' && c.rank >= 13)
    .sort((a, b) => b.rank - a.rank);
  if (highSpades.length > 0) return highSpades[0];

  const hearts = legalCards
    .filter((c) => c.suit === 'hearts')
    .sort((a, b) => b.rank - a.rank);
  if (hearts.length > 0 && (heartsBroken || trickNumber > 1)) {
    return hearts[0];
  }

  // Otherwise dump highest card to reduce future trick-taking risk
  const sortedDesc = [...legalCards].sort((a, b) => b.rank - a.rank);
  return sortedDesc[0];
}

export class HeartsRoomManager {
  private rooms = new Map<string, InternalRoom>();
  private socketToMember = new Map<
    WebSocket,
    { roomCode: string; playerId: string }
  >();
  private cleanupInterval: ReturnType<typeof setInterval>;

  constructor() {
    this.cleanupInterval = setInterval(() => this.pruneIdleRooms(), 60_000);
  }

  public dispose(): void {
    clearInterval(this.cleanupInterval);
    for (const room of this.rooms.values()) {
      this.clearRoomTimers(room);
    }
    this.rooms.clear();
  }

  public getPublicRooms(): PublicRoomSummary[] {
    const summaries: PublicRoomSummary[] = [];
    for (const room of this.rooms.values()) {
      if (!room.isPublic) continue;
      if (room.phase === 'game_over') continue;

      const humanSeats = room.seats.filter((s) => !s.isBot && s.playerId !== null);
      const connectedHumans = humanSeats.filter((s) => s.isConnected);
      if (connectedHumans.length === 0) continue;

      const openSeats =
        room.phase === 'lobby'
          ? room.seats.filter((s) => s.playerId === null).length
          : room.seats.filter((s) => s.isBot || !s.isConnected).length;

      if (openSeats <= 0) continue;

      const host = room.seats.find((s) => s.isHost) ?? connectedHumans[0];
      summaries.push({
        roomCode: room.roomCode,
        hostName: host?.name ?? 'Host',
        humanCount: connectedHumans.length,
        openSeats,
        targetScore: room.targetScore,
        phase: room.phase,
        createdAt: room.createdAt,
      });
    }
    return summaries.sort((a, b) => b.createdAt - a.createdAt).slice(0, 12);
  }

  public createRoom(
    ws: WebSocket,
    playerId: string,
    rawName: string,
    targetScore: number,
    isPublic: boolean,
    quickSolo = false
  ): void {
    this.detachSocket(ws, false);

    const safeTarget = targetScore === 50 ? 50 : 100;
    const roomCode = generateRoomCode(new Set(this.rooms.keys()));
    const name = sanitizeName(rawName);

    const seats: [InternalSeat, InternalSeat, InternalSeat, InternalSeat] = [
      createEmptySeat(0),
      createEmptySeat(1),
      createEmptySeat(2),
      createEmptySeat(3),
    ];

    seats[0] = {
      ...seats[0],
      playerId,
      name,
      isBot: false,
      isConnected: true,
      isHost: true,
      socket: ws,
    };

    const room: InternalRoom = {
      roomCode,
      targetScore: safeTarget,
      isPublic: quickSolo ? false : isPublic,
      phase: 'lobby',
      roundNumber: 0,
      trickNumber: 0,
      passDirection: 'left',
      heartsBroken: false,
      currentTurnSeat: null,
      leadSeat: null,
      currentTrick: [],
      lastTrickWinner: null,
      lastTrickPoints: 0,
      seats,
      roundHistory: [],
      winners: [],
      statusMessage: 'Waiting for players to join the table.',
      lastEventType: 'none',
      lastEventSeq: 0,
      createdAt: Date.now(),
      lastActivityAt: Date.now(),
      timers: new Set(),
    };

    this.rooms.set(roomCode, room);
    this.socketToMember.set(ws, { roomCode, playerId });

    if (quickSolo) {
      this.startGameInternal(room);
    } else {
      this.broadcastRoomState(room);
    }
  }

  public joinRoom(
    ws: WebSocket,
    rawCode: string,
    playerId: string,
    rawName: string
  ): void {
    const roomCode = rawCode.trim().toUpperCase();
    const room = this.rooms.get(roomCode);
    if (!room) {
      this.sendMessage(ws, {
        type: 'error',
        message: `Table ${roomCode || 'code'} was not found. Double-check the 4-character code.`,
      });
      return;
    }

    const name = sanitizeName(rawName);
    this.detachSocket(ws, false);

    // 1. Check if this playerId is already seated (reconnect)
    let seat = room.seats.find((s) => s.playerId === playerId);
    if (seat) {
      seat.socket = ws;
      seat.isConnected = true;
      seat.isBot = false;
      seat.name = name;
    } else if (room.phase === 'lobby') {
      // 2. Claim an open seat in lobby
      seat = room.seats.find((s) => s.playerId === null);
      if (!seat) {
        this.sendMessage(ws, {
          type: 'error',
          message: 'This table is already full with 4 players.',
        });
        return;
      }
      seat.playerId = playerId;
      seat.name = name;
      seat.isBot = false;
      seat.isConnected = true;
      seat.socket = ws;
    } else {
      // 3. In-progress table: allow taking over a bot or disconnected seat
      seat =
        room.seats.find((s) => s.isBot) ??
        room.seats.find((s) => !s.isConnected);
      if (!seat) {
        this.sendMessage(ws, {
          type: 'error',
          message: 'All 4 seats at this active table are occupied.',
        });
        return;
      }
      seat.playerId = playerId;
      seat.name = name;
      seat.isBot = false;
      seat.isConnected = true;
      seat.socket = ws;
    }

    // Ensure someone is host
    if (!room.seats.some((s) => s.isHost && !s.isBot && s.isConnected)) {
      for (const s of room.seats) s.isHost = false;
      seat.isHost = true;
    }

    room.lastActivityAt = Date.now();
    this.socketToMember.set(ws, { roomCode: room.roomCode, playerId });
    this.broadcastRoomState(room);
  }

  public leaveRoom(ws: WebSocket): void {
    this.detachSocket(ws, true);
    this.sendMessage(ws, { type: 'left_room' });
  }

  public handleDisconnect(ws: WebSocket): void {
    this.detachSocket(ws, false);
  }

  public startGame(ws: WebSocket): void {
    const ctx = this.getMemberContext(ws);
    if (!ctx) return;
    const { room, seat } = ctx;

    if (room.phase !== 'lobby') return;
    if (!seat.isHost) {
      this.sendMessage(ws, {
        type: 'error',
        message: 'Only the table host can deal the opening hand.',
      });
      return;
    }

    this.startGameInternal(room);
  }

  public submitPass(ws: WebSocket, cardIds: string[]): void {
    const ctx = this.getMemberContext(ws);
    if (!ctx) return;
    const { room, seat } = ctx;

    if (room.phase !== 'passing') return;
    if (seat.pendingPassIds.length === 3) return;

    const uniqueIds = Array.from(new Set(cardIds));
    if (uniqueIds.length !== 3) {
      this.sendMessage(ws, {
        type: 'error',
        message: 'Choose exactly 3 cards to pass.',
      });
      return;
    }

    const handIds = new Set(seat.hand.map((c) => c.id));
    if (!uniqueIds.every((id) => handIds.has(id))) {
      this.sendMessage(ws, {
        type: 'error',
        message: 'Selected cards are no longer in your hand.',
      });
      return;
    }

    seat.pendingPassIds = uniqueIds;
    room.lastActivityAt = Date.now();

    if (room.seats.every((s) => s.pendingPassIds.length === 3)) {
      this.completePassExchange(room);
    } else {
      this.broadcastRoomState(room);
    }
  }

  public playCard(ws: WebSocket, cardId: string): void {
    const ctx = this.getMemberContext(ws);
    if (!ctx) return;
    const { room, seat } = ctx;

    if (room.phase !== 'playing') return;
    if (room.currentTurnSeat !== seat.seatIndex) return;

    const legal = getLegalCards(
      seat.hand,
      room.currentTrick,
      room.heartsBroken,
      room.trickNumber
    );
    const chosen = legal.find((c) => c.id === cardId);
    if (!chosen) {
      this.sendMessage(ws, {
        type: 'error',
        message: 'That card cannot be played on this trick.',
      });
      return;
    }

    this.executeCardPlay(room, seat.seatIndex, chosen);
  }

  public nextRound(ws: WebSocket): void {
    const ctx = this.getMemberContext(ws);
    if (!ctx) return;
    const { room } = ctx;

    if (room.phase !== 'round_summary') return;
    this.dealNextRound(room);
  }

  public playAgain(ws: WebSocket): void {
    const ctx = this.getMemberContext(ws);
    if (!ctx) return;
    const { room } = ctx;

    if (room.phase !== 'game_over') return;
    this.clearRoomTimers(room);
    room.roundNumber = 0;
    room.roundHistory = [];
    room.winners = [];
    for (const seat of room.seats) {
      seat.totalScore = 0;
      seat.handPoints = 0;
      seat.tricksWon = 0;
      seat.hand = [];
      seat.pendingPassIds = [];
      seat.receivedCardIds = [];
    }
    this.dealNextRound(room);
  }

  public sendReaction(ws: WebSocket, rawText: string): void {
    const ctx = this.getMemberContext(ws);
    if (!ctx) return;
    const { room, seat } = ctx;

    const text = rawText.trim().slice(0, 24);
    if (!text) return;

    seat.lastReaction = { text, timestamp: Date.now() };
    room.lastActivityAt = Date.now();
    this.broadcastRoomState(room);
  }

  private getMemberContext(
    ws: WebSocket
  ): { room: InternalRoom; seat: InternalSeat } | null {
    const membership = this.socketToMember.get(ws);
    if (!membership) return null;
    const room = this.rooms.get(membership.roomCode);
    if (!room) return null;
    const seat = room.seats.find((s) => s.playerId === membership.playerId);
    if (!seat) return null;
    return { room, seat };
  }

  private detachSocket(ws: WebSocket, explicitLeave: boolean): void {
    const membership = this.socketToMember.get(ws);
    if (!membership) return;
    this.socketToMember.delete(ws);

    const room = this.rooms.get(membership.roomCode);
    if (!room) return;

    const seat = room.seats.find((s) => s.playerId === membership.playerId);
    if (!seat || seat.socket !== ws) return;

    seat.socket = null;
    seat.isConnected = false;

    if (room.phase === 'lobby' && explicitLeave) {
      const wasHost = seat.isHost;
      room.seats[seat.seatIndex] = createEmptySeat(seat.seatIndex);
      if (wasHost) {
        const nextHuman = room.seats.find((s) => s.playerId && s.isConnected);
        if (nextHuman) {
          nextHuman.isHost = true;
        }
      }
    } else if (room.phase !== 'lobby' && explicitLeave) {
      // Replace leaving player with a bot so remaining friends can keep playing
      const used = new Set(room.seats.map((s) => s.name.toLowerCase()));
      seat.isBot = true;
      seat.isHost = false;
      seat.playerId = null;
      seat.name = pickBotName(used);

      if (!room.seats.some((s) => s.isHost && !s.isBot && s.isConnected)) {
        const nextHuman = room.seats.find((s) => !s.isBot && s.isConnected);
        if (nextHuman) nextHuman.isHost = true;
      }

      this.scheduleBotsIfNeeded(room);
    }

    const anyConnectedHuman = room.seats.some((s) => !s.isBot && s.isConnected);
    if (!anyConnectedHuman && explicitLeave) {
      this.clearRoomTimers(room);
      this.rooms.delete(room.roomCode);
      return;
    }

    this.broadcastRoomState(room);
  }

  private startGameInternal(room: InternalRoom): void {
    const usedNames = new Set(
      room.seats
        .filter((s) => s.playerId !== null)
        .map((s) => s.name.toLowerCase())
    );

    for (const seat of room.seats) {
      if (seat.playerId === null) {
        seat.isBot = true;
        seat.isConnected = true;
        seat.name = pickBotName(usedNames);
      }
    }

    room.roundNumber = 0;
    room.roundHistory = [];
    room.winners = [];
    this.dealNextRound(room);
  }

  private dealNextRound(room: InternalRoom): void {
    this.clearRoomTimers(room);

    room.roundNumber += 1;
    room.trickNumber = 1;
    room.heartsBroken = false;
    room.currentTrick = [];
    room.lastTrickWinner = null;
    room.lastTrickPoints = 0;
    room.passDirection = getPassDirection(room.roundNumber);

    const deck = shuffleDeck(createDeck());
    for (let i = 0; i < 4; i++) {
      const seat = room.seats[i];
      seat.hand = sortHand(deck.slice(i * 13, (i + 1) * 13));
      seat.handPoints = 0;
      seat.tricksWon = 0;
      seat.pendingPassIds = [];
      seat.receivedCardIds = [];
    }

    if (room.passDirection === 'hold') {
      this.beginPlayingPhase(room, 'Hold hand — no cards passed this round.');
    } else {
      room.phase = 'passing';
      room.currentTurnSeat = null;
      room.leadSeat = null;
      room.statusMessage = `Select 3 cards to pass ${room.passDirection}.`;
      room.lastEventType = 'none';
      this.broadcastRoomState(room);
      this.scheduleBotsIfNeeded(room);
    }
  }

  private completePassExchange(room: InternalRoom): void {
    const outgoing: [Card[], Card[], Card[], Card[]] = [[], [], [], []];

    for (let i = 0; i < 4; i++) {
      const seat = room.seats[i];
      const passSet = new Set(seat.pendingPassIds);
      outgoing[i] = seat.hand.filter((c) => passSet.has(c.id));
      seat.hand = seat.hand.filter((c) => !passSet.has(c.id));
      seat.pendingPassIds = [];
    }

    for (let from = 0; from < 4; from++) {
      const target = getPassTargetSeat(from, room.passDirection);
      const cards = outgoing[from];
      room.seats[target].hand = sortHand([...room.seats[target].hand, ...cards]);
      room.seats[target].receivedCardIds = cards.map((c) => c.id);
    }

    room.lastEventType = 'pass_complete';
    room.lastEventSeq += 1;
    this.beginPlayingPhase(room, 'Cards exchanged. Holder of 2♣ leads.');
  }

  private beginPlayingPhase(room: InternalRoom, leadMessage?: string): void {
    let starterSeat = 0;
    for (const seat of room.seats) {
      if (seat.hand.some((c) => c.suit === 'clubs' && c.rank === 2)) {
        starterSeat = seat.seatIndex;
        break;
      }
    }

    room.phase = 'playing';
    room.leadSeat = starterSeat;
    room.currentTurnSeat = starterSeat;
    room.statusMessage =
      leadMessage ?? `${room.seats[starterSeat].name} leads with 2♣.`;
    room.lastActivityAt = Date.now();
    this.broadcastRoomState(room);
    this.scheduleBotsIfNeeded(room);
  }

  private executeCardPlay(
    room: InternalRoom,
    seatIndex: number,
    card: Card
  ): void {
    const seat = room.seats[seatIndex];
    seat.hand = seat.hand.filter((c) => c.id !== card.id);
    // Clear received highlights once play gets going
    if (room.trickNumber >= 2) {
      seat.receivedCardIds = [];
    }

    room.currentTrick.push({ seatIndex, card });
    room.lastActivityAt = Date.now();

    let eventType: ClientGameState['lastEventType'] = 'card_played';
    let message = `${seat.name} played ${formatRank(card.rank)}${suitSymbol(card.suit)}`;

    if (card.suit === 'hearts' && !room.heartsBroken) {
      room.heartsBroken = true;
      eventType = 'hearts_broken';
      message = `${seat.name} broke Hearts!`;
    } else if (isQueenOfSpades(card)) {
      eventType = 'queen_spades';
      message = `${seat.name} played the Queen of Spades!`;
    }

    room.lastEventType = eventType;
    room.lastEventSeq += 1;

    if (room.currentTrick.length < 4) {
      room.currentTurnSeat = (seatIndex + 1) % 4;
      const nextSeat = room.seats[room.currentTurnSeat];
      const leadSuit = room.currentTrick[0].card.suit;
      room.statusMessage =
        eventType === 'hearts_broken' || eventType === 'queen_spades'
          ? message
          : `${nextSeat.name}'s turn — follow ${suitLabel(leadSuit)}`;
      this.broadcastRoomState(room);
      this.scheduleBotsIfNeeded(room);
      return;
    }

    // Trick complete!
    const { winnerSeat, points } = evaluateTrickWinner(room.currentTrick);
    const winner = room.seats[winnerSeat];
    winner.handPoints += points;
    winner.tricksWon += 1;

    room.phase = 'trick_end';
    room.currentTurnSeat = null;
    room.lastTrickWinner = winnerSeat;
    room.lastTrickPoints = points;
    room.lastEventType = 'trick_won';
    room.lastEventSeq += 1;
    room.statusMessage =
      points > 0
        ? `${winner.name} takes the trick (+${points} ${points === 1 ? 'pt' : 'pts'})`
        : `${winner.name} takes the trick`;

    this.broadcastRoomState(room);

    this.scheduleTimer(room, 1250, () => {
      if (room.phase !== 'trick_end') return;
      this.finishTrick(room, winnerSeat);
    });
  }

  private finishTrick(room: InternalRoom, winnerSeat: number): void {
    room.currentTrick = [];
    room.lastTrickWinner = null;
    room.lastTrickPoints = 0;

    if (room.trickNumber >= 13 || room.seats[0].hand.length === 0) {
      this.finishRound(room);
      return;
    }

    room.trickNumber += 1;
    room.phase = 'playing';
    room.leadSeat = winnerSeat;
    room.currentTurnSeat = winnerSeat;
    room.statusMessage = `${room.seats[winnerSeat].name} leads trick ${room.trickNumber}.`;
    this.broadcastRoomState(room);
    this.scheduleBotsIfNeeded(room);
  }

  private finishRound(room: InternalRoom): void {
    let shotMoonSeat: number | null = null;
    for (const seat of room.seats) {
      if (seat.handPoints === 26) {
        shotMoonSeat = seat.seatIndex;
        break;
      }
    }

    const roundScores: [number, number, number, number] = [0, 0, 0, 0];
    for (let i = 0; i < 4; i++) {
      const seat = room.seats[i];
      const delta =
        shotMoonSeat !== null ? (i === shotMoonSeat ? 0 : 26) : seat.handPoints;
      roundScores[i] = delta;
      seat.totalScore += delta;
    }

    room.roundHistory.push({
      roundNumber: room.roundNumber,
      passDirection: room.passDirection,
      scores: roundScores,
      shotMoonSeat,
    });

    const maxScore = Math.max(...room.seats.map((s) => s.totalScore));
    if (maxScore >= room.targetScore) {
      const minScore = Math.min(...room.seats.map((s) => s.totalScore));
      room.winners = room.seats
        .filter((s) => s.totalScore === minScore)
        .map((s) => s.seatIndex);
      room.phase = 'game_over';
      room.lastEventType = 'game_over';
      room.lastEventSeq += 1;
      const winnerNames = room.winners
        .map((idx) => room.seats[idx].name)
        .join(' & ');
      room.statusMessage = `${winnerNames} wins the match with ${minScore} pts!`;
    } else {
      room.phase = 'round_summary';
      room.lastEventType = 'round_end';
      room.lastEventSeq += 1;
      room.statusMessage =
        shotMoonSeat !== null
          ? `${room.seats[shotMoonSeat].name} shot the moon! Everyone else takes +26.`
          : `Hand ${room.roundNumber} complete.`;
    }

    this.broadcastRoomState(room);
  }

  private scheduleBotsIfNeeded(room: InternalRoom): void {
    if (room.phase === 'passing') {
      for (const seat of room.seats) {
        if (seat.isBot && seat.pendingPassIds.length < 3) {
          const delay = 450 + Math.floor(Math.random() * 450);
          const seatIdx = seat.seatIndex;
          this.scheduleTimer(room, delay, () => {
            if (room.phase !== 'passing') return;
            const bot = room.seats[seatIdx];
            if (!bot.isBot || bot.pendingPassIds.length === 3) return;
            bot.pendingPassIds = chooseBotPassCards(bot.hand);
            if (room.seats.every((s) => s.pendingPassIds.length === 3)) {
              this.completePassExchange(room);
            } else {
              this.broadcastRoomState(room);
            }
          });
        }
      }
      return;
    }

    if (room.phase === 'playing' && room.currentTurnSeat !== null) {
      const turnSeat = room.currentTurnSeat;
      const current = room.seats[turnSeat];
      if (!current.isBot) return;

      const delay = 620 + Math.floor(Math.random() * 260);
      this.scheduleTimer(room, delay, () => {
        if (room.phase !== 'playing' || room.currentTurnSeat !== turnSeat) {
          return;
        }
        const bot = room.seats[turnSeat];
        if (!bot.isBot) return;
        const legal = getLegalCards(
          bot.hand,
          room.currentTrick,
          room.heartsBroken,
          room.trickNumber
        );
        if (legal.length === 0) return;
        const card = chooseBotPlayCard(
          bot.hand,
          legal,
          room.currentTrick,
          room.heartsBroken,
          room.trickNumber
        );
        this.executeCardPlay(room, turnSeat, card);
      });
    }
  }

  private scheduleTimer(
    room: InternalRoom,
    ms: number,
    callback: () => void
  ): void {
    const timer = setTimeout(() => {
      room.timers.delete(timer);
      callback();
    }, ms);
    room.timers.add(timer);
  }

  private clearRoomTimers(room: InternalRoom): void {
    for (const t of room.timers) {
      clearTimeout(t);
    }
    room.timers.clear();
  }

  private buildClientState(
    room: InternalRoom,
    forSeatIndex: number
  ): ClientGameState {
    const now = Date.now();
    const mySeat = room.seats[forSeatIndex];

    const seatsView = room.seats.map((s): SeatView => {
      const reaction =
        s.lastReaction && now - s.lastReaction.timestamp < 5000
          ? s.lastReaction
          : null;
      return {
        seatIndex: s.seatIndex,
        playerId: s.playerId,
        name: s.name,
        isBot: s.isBot,
        isConnected: s.isConnected,
        isHost: s.isHost,
        cardCount: s.hand.length,
        handPoints: s.handPoints,
        totalScore: s.totalScore,
        tricksWon: s.tricksWon,
        hasPassed: s.pendingPassIds.length === 3,
        lastReaction: reaction,
      };
    }) as [SeatView, SeatView, SeatView, SeatView];

    const isMyTurn =
      room.phase === 'playing' && room.currentTurnSeat === forSeatIndex;
    const validCardIds = isMyTurn
      ? getLegalCards(
          mySeat.hand,
          room.currentTrick,
          room.heartsBroken,
          room.trickNumber
        ).map((c) => c.id)
      : [];

    return {
      roomCode: room.roomCode,
      targetScore: room.targetScore,
      isPublic: room.isPublic,
      phase: room.phase,
      roundNumber: room.roundNumber,
      trickNumber: room.trickNumber,
      passDirection: room.passDirection,
      heartsBroken: room.heartsBroken,
      currentTurnSeat: room.currentTurnSeat,
      leadSeat: room.leadSeat,
      currentTrick: room.currentTrick,
      lastTrickWinner: room.lastTrickWinner,
      lastTrickPoints: room.lastTrickPoints,
      seats: seatsView,
      mySeatIndex: forSeatIndex,
      myHand: mySeat.hand,
      myPassedCardIds: mySeat.pendingPassIds,
      myReceivedCardIds: mySeat.receivedCardIds,
      validCardIds,
      roundHistory: room.roundHistory,
      winners: room.winners,
      statusMessage: room.statusMessage,
      lastEventType: room.lastEventType,
      lastEventSeq: room.lastEventSeq,
    };
  }

  private broadcastRoomState(room: InternalRoom): void {
    for (const seat of room.seats) {
      if (seat.socket && seat.socket.readyState === 1) {
        const state = this.buildClientState(room, seat.seatIndex);
        this.sendMessage(seat.socket, { type: 'state', state });
      }
    }
  }

  private sendMessage(ws: WebSocket, msg: ServerMessage): void {
    if (ws.readyState === 1) {
      ws.send(JSON.stringify(msg));
    }
  }

  private pruneIdleRooms(): void {
    const cutoff = Date.now() - 30 * 60_000;
    for (const [code, room] of this.rooms.entries()) {
      const anyConnected = room.seats.some((s) => !s.isBot && s.isConnected);
      if (!anyConnected && room.lastActivityAt < cutoff) {
        this.clearRoomTimers(room);
        this.rooms.delete(code);
      }
    }
  }
}
