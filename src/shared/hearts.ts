export type Suit = 'clubs' | 'diamonds' | 'spades' | 'hearts';
export type Rank = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14;

export interface Card {
  id: string;
  suit: Suit;
  rank: Rank;
}

export type PassDirection = 'left' | 'right' | 'across' | 'hold';

export type GamePhase =
  | 'lobby'
  | 'passing'
  | 'playing'
  | 'trick_end'
  | 'round_summary'
  | 'game_over';

export interface PlayerReaction {
  text: string;
  timestamp: number;
}

export interface SeatView {
  seatIndex: number;
  playerId: string | null;
  name: string;
  isBot: boolean;
  isConnected: boolean;
  isHost: boolean;
  cardCount: number;
  handPoints: number;
  totalScore: number;
  tricksWon: number;
  hasPassed: boolean;
  lastReaction: PlayerReaction | null;
}

export interface TrickPlay {
  seatIndex: number;
  card: Card;
}

export interface RoundHistoryEntry {
  roundNumber: number;
  passDirection: PassDirection;
  scores: [number, number, number, number];
  shotMoonSeat: number | null;
}

export interface ClientGameState {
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
  seats: [SeatView, SeatView, SeatView, SeatView];
  mySeatIndex: number;
  myHand: Card[];
  myPassedCardIds: string[];
  myReceivedCardIds: string[];
  validCardIds: string[];
  roundHistory: RoundHistoryEntry[];
  winners: number[];
  statusMessage: string;
  lastEventType:
    | 'none'
    | 'card_played'
    | 'hearts_broken'
    | 'queen_spades'
    | 'trick_won'
    | 'pass_complete'
    | 'round_end'
    | 'game_over';
  lastEventSeq: number;
}

export interface PublicRoomSummary {
  roomCode: string;
  hostName: string;
  humanCount: number;
  openSeats: number;
  targetScore: number;
  phase: GamePhase;
  createdAt: number;
}

export type ClientMessage =
  | {
      type: 'create_room';
      playerId: string;
      name: string;
      targetScore: number;
      isPublic: boolean;
      quickSolo?: boolean;
    }
  | {
      type: 'join_room';
      roomCode: string;
      playerId: string;
      name: string;
    }
  | {
      type: 'leave_room';
    }
  | {
      type: 'start_game';
    }
  | {
      type: 'submit_pass';
      cardIds: string[];
    }
  | {
      type: 'play_card';
      cardId: string;
    }
  | {
      type: 'next_round';
    }
  | {
      type: 'play_again';
    }
  | {
      type: 'send_reaction';
      text: string;
    }
  | {
      type: 'list_rooms';
    };

export type ServerMessage =
  | { type: 'state'; state: ClientGameState }
  | { type: 'rooms'; rooms: PublicRoomSummary[] }
  | { type: 'left_room' }
  | { type: 'error'; message: string };

export const SUIT_ORDER: Record<Suit, number> = {
  clubs: 0,
  diamonds: 1,
  spades: 2,
  hearts: 3,
};

export const SUITS: Suit[] = ['clubs', 'diamonds', 'spades', 'hearts'];
export const RANKS: Rank[] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];

export const QUICK_REACTIONS = [
  'Nice play',
  'Ouch!',
  'Watch out',
  'Well played',
] as const;

export function createDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({
        id: `${suit}-${rank}`,
        suit,
        rank,
      });
    }
  }
  return deck;
}

export function shuffleDeck(cards: Card[]): Card[] {
  const copy = [...cards];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function sortHand(cards: Card[]): Card[] {
  return [...cards].sort((a, b) => {
    if (a.suit !== b.suit) {
      return SUIT_ORDER[a.suit] - SUIT_ORDER[b.suit];
    }
    return a.rank - b.rank;
  });
}

export function isQueenOfSpades(card: Card): boolean {
  return card.suit === 'spades' && card.rank === 12;
}

export function cardPoints(card: Card): number {
  if (card.suit === 'hearts') return 1;
  if (isQueenOfSpades(card)) return 13;
  return 0;
}

export function isPenaltyCard(card: Card): boolean {
  return cardPoints(card) > 0;
}

export function getPassDirection(roundNumber: number): PassDirection {
  const mod = (roundNumber - 1) % 4;
  if (mod === 0) return 'left';
  if (mod === 1) return 'right';
  if (mod === 2) return 'across';
  return 'hold';
}

export function getPassTargetSeat(
  fromSeat: number,
  direction: PassDirection
): number {
  if (direction === 'left') return (fromSeat + 1) % 4;
  if (direction === 'right') return (fromSeat + 3) % 4;
  if (direction === 'across') return (fromSeat + 2) % 4;
  return fromSeat;
}

export function getLegalCards(
  hand: Card[],
  currentTrick: TrickPlay[],
  heartsBroken: boolean,
  trickNumber: number
): Card[] {
  if (hand.length === 0) return [];

  // Leading a trick
  if (currentTrick.length === 0) {
    if (trickNumber === 1) {
      const twoOfClubs = hand.find((c) => c.suit === 'clubs' && c.rank === 2);
      if (twoOfClubs) return [twoOfClubs];
    }
    if (!heartsBroken) {
      const nonHearts = hand.filter((c) => c.suit !== 'hearts');
      if (nonHearts.length > 0) return nonHearts;
    }
    return [...hand];
  }

  // Following a trick
  const leadSuit = currentTrick[0].card.suit;
  const matchingSuit = hand.filter((c) => c.suit === leadSuit);
  if (matchingSuit.length > 0) {
    return matchingSuit;
  }

  // Void in lead suit
  if (trickNumber === 1) {
    const safeCards = hand.filter((c) => !isPenaltyCard(c));
    if (safeCards.length > 0) {
      return safeCards;
    }
  }

  return [...hand];
}

export function evaluateTrickWinner(trick: TrickPlay[]): {
  winnerSeat: number;
  points: number;
} {
  if (trick.length === 0) {
    return { winnerSeat: 0, points: 0 };
  }
  const leadSuit = trick[0].card.suit;
  let winningPlay = trick[0];
  let points = 0;

  for (const play of trick) {
    points += cardPoints(play.card);
    if (play.card.suit === leadSuit && play.card.rank > winningPlay.card.rank) {
      winningPlay = play;
    }
  }

  return {
    winnerSeat: winningPlay.seatIndex,
    points,
  };
}

export function formatRank(rank: Rank): string {
  if (rank === 11) return 'J';
  if (rank === 12) return 'Q';
  if (rank === 13) return 'K';
  if (rank === 14) return 'A';
  return String(rank);
}

export function suitSymbol(suit: Suit): string {
  switch (suit) {
    case 'clubs':
      return '♣';
    case 'diamonds':
      return '♦';
    case 'spades':
      return '♠';
    case 'hearts':
      return '♥';
  }
}

export function suitLabel(suit: Suit): string {
  switch (suit) {
    case 'clubs':
      return 'Clubs';
    case 'diamonds':
      return 'Diamonds';
    case 'spades':
      return 'Spades';
    case 'hearts':
      return 'Hearts';
  }
}

export function passDirectionLabel(direction: PassDirection): string {
  switch (direction) {
    case 'left':
      return 'Pass Left';
    case 'right':
      return 'Pass Right';
    case 'across':
      return 'Pass Across';
    case 'hold':
      return 'Hold Hand';
  }
}
