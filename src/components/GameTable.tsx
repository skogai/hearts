import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Copy,
  MessageSquare,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  type Card,
  type ClientGameState,
  QUICK_REACTIONS,
  type SeatView,
  formatRank,
  passDirectionLabel,
  suitSymbol,
} from '../shared/hearts';
import { soundFx } from '../lib/sound';
import { CardBack, PlayingCard, SuitIcon } from './PlayingCard';
import { ScorecardContent, ScorecardSheet } from './ScorecardSheet';

interface GameTableProps {
  state: ClientGameState;
  onSubmitPass: (cardIds: string[]) => void;
  onPlayCard: (cardId: string) => void;
  onNextRound: () => void;
  onPlayAgain: () => void;
  onSendReaction: (text: string) => void;
  onLeave: () => void;
  onOpenRules: () => void;
}

function OpponentSeat({
  seat,
  isTurn,
  position,
  isTrickWinner,
  isPassing,
}: {
  seat: SeatView;
  isTurn: boolean;
  position: 'top' | 'left' | 'right';
  isTrickWinner: boolean;
  isPassing: boolean;
}) {
  const miniCards = Math.min(5, Math.max(0, Math.ceil(seat.cardCount / 2.6)));
  const isSide = position === 'left' || position === 'right';

  return (
    <div
      className={`relative flex ${
        isSide ? 'flex-col items-center' : 'flex-col items-center'
      }`}
    >
      {/* Floating reaction callout */}
      <AnimatePresence>
        {seat.lastReaction && (
          <motion.div
            key={seat.lastReaction.timestamp}
            initial={{ opacity: 0, y: 6, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
            className="absolute -top-8 z-30 px-2.5 py-1 rounded-lg bg-[#FFFDF9] text-[#111C15] text-xs font-semibold shadow-lg whitespace-nowrap"
          >
            {seat.lastReaction.text}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Seat identity panel */}
      <div
        className={`rounded-xl px-2.5 py-1.5 sm:px-3 sm:py-2 transition-all duration-150 border ${
          isTurn || isTrickWinner
            ? 'bg-[#143F2C]/95 border-[#D4A24C] shadow-md shadow-black/30'
            : 'bg-[#0B281B]/85 border-white/10'
        } ${isSide ? 'max-w-[92px] sm:max-w-[120px]' : 'max-w-[170px]'}`}
      >
        <div className="flex items-center justify-center gap-1.5">
          <span className="text-xs sm:text-sm font-semibold text-[#FFFDF9] truncate">
            {seat.name}
          </span>
        </div>

        <div className="mt-0.5 flex items-center justify-center gap-1 text-[11px] font-mono-num text-[#B7CEBF] whitespace-nowrap">
          <span>{seat.totalScore} pts</span>
          {seat.handPoints > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#F18B94]">+{seat.handPoints}</span>
            </>
          )}
        </div>

        {/* Non-hue-only status line */}
        {(isTurn || isTrickWinner || (isPassing && seat.hasPassed) || !seat.isConnected) && (
          <div className="mt-0.5 text-center text-[10px] font-semibold tracking-tight text-[#E6C57B] whitespace-nowrap">
            {isTrickWinner
              ? 'Won trick'
              : isTurn
                ? 'Turn'
                : isPassing && seat.hasPassed
                  ? 'Ready'
                  : !seat.isConnected
                    ? 'Offline'
                    : ''}
          </div>
        )}
      </div>

      {/* Compact card count back fan */}
      {seat.cardCount > 0 && (
        <div className="mt-1.5 flex items-center justify-center">
          <div className="flex -space-x-3.5">
            {Array.from({ length: miniCards }).map((_, idx) => (
              <CardBack key={idx} size="xs" />
            ))}
          </div>
          <span className="ml-1.5 font-mono-num text-[11px] text-[#9EB9A8]">
            {seat.cardCount}
          </span>
        </div>
      )}
    </div>
  );
}

export function GameTable({
  state,
  onSubmitPass,
  onPlayCard,
  onNextRound,
  onPlayAgain,
  onSendReaction,
  onLeave,
  onOpenRules,
}: GameTableProps) {
  const [selectedPassIds, setSelectedPassIds] = useState<string[]>([]);
  const [previewCardId, setPreviewCardId] = useState<string | null>(null);
  const [scorecardOpen, setScorecardOpen] = useState(false);
  const [reactionsOpen, setReactionsOpen] = useState(false);
  const [muted, setMuted] = useState<boolean>(() => soundFx.isMuted());
  const [copiedCode, setCopiedCode] = useState(false);

  const lastSoundSeqRef = useRef<number>(state.lastEventSeq);

  // Play tactile Web Audio feedback on game events
  useEffect(() => {
    if (state.lastEventSeq === lastSoundSeqRef.current) return;
    lastSoundSeqRef.current = state.lastEventSeq;

    switch (state.lastEventType) {
      case 'card_played':
        soundFx.playCardSnap();
        break;
      case 'hearts_broken':
        soundFx.playHeartsBroken();
        break;
      case 'queen_spades':
        soundFx.playQueenSpades();
        break;
      case 'trick_won':
        soundFx.playTrickWon();
        break;
      case 'pass_complete':
        soundFx.playSelect();
        break;
      case 'round_end':
      case 'game_over':
        soundFx.playRoundEnd();
        break;
    }
  }, [state.lastEventSeq, state.lastEventType]);

  // Reset local selection when hand or phase changes
  useEffect(() => {
    if (state.phase !== 'passing') {
      setSelectedPassIds([]);
    }
    if (state.phase !== 'playing' || state.currentTurnSeat !== state.mySeatIndex) {
      setPreviewCardId(null);
    }
  }, [state.phase, state.currentTurnSeat, state.mySeatIndex, state.roundNumber]);

  // Clear preview if card is no longer in hand
  useEffect(() => {
    if (previewCardId && !state.myHand.some((c) => c.id === previewCardId)) {
      setPreviewCardId(null);
    }
  }, [previewCardId, state.myHand]);

  const mySeat = state.seats[state.mySeatIndex];
  const leftSeat = state.seats[(state.mySeatIndex + 1) % 4];
  const topSeat = state.seats[(state.mySeatIndex + 2) % 4];
  const rightSeat = state.seats[(state.mySeatIndex + 3) % 4];

  const validSet = useMemo(() => new Set(state.validCardIds), [state.validCardIds]);
  const receivedSet = useMemo(
    () => new Set(state.myReceivedCardIds),
    [state.myReceivedCardIds]
  );

  const isMyTurn =
    state.phase === 'playing' && state.currentTurnSeat === state.mySeatIndex;
  const isPassingPhase = state.phase === 'passing';
  const hasSubmittedPass = mySeat.hasPassed;

  const previewCard: Card | null = useMemo(
    () => state.myHand.find((c) => c.id === previewCardId) ?? null,
    [state.myHand, previewCardId]
  );

  const toggleMute = () => {
    const next = !muted;
    soundFx.setMuted(next);
    setMuted(next);
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(state.roomCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleCardTap = (card: Card) => {
    if (isPassingPhase) {
      if (hasSubmittedPass) return;
      soundFx.playSelect();
      setSelectedPassIds((prev) => {
        if (prev.includes(card.id)) {
          return prev.filter((id) => id !== card.id);
        }
        if (prev.length >= 3) {
          return [...prev.slice(1), card.id];
        }
        return [...prev, card.id];
      });
      return;
    }

    if (!isMyTurn || !validSet.has(card.id)) return;

    // Double-tap safety on phone: first tap lifts & previews, second tap plays!
    if (previewCardId === card.id) {
      setPreviewCardId(null);
      onPlayCard(card.id);
    } else {
      soundFx.playSelect();
      setPreviewCardId(card.id);
    }
  };

  const handleConfirmPlay = () => {
    if (!previewCard || !isMyTurn || !validSet.has(previewCard.id)) return;
    setPreviewCardId(null);
    onPlayCard(previewCard.id);
  };

  const handleConfirmPass = () => {
    if (selectedPassIds.length !== 3 || hasSubmittedPass) return;
    onSubmitPass(selectedPassIds);
  };

  // Map trick plays by relative screen position (bottom, left, top, right)
  const trickByPosition = useMemo(() => {
    const map: Partial<Record<'bottom' | 'left' | 'top' | 'right', { card: Card; seatIndex: number }>> = {};
    for (const play of state.currentTrick) {
      const rel = (play.seatIndex - state.mySeatIndex + 4) % 4;
      const pos = rel === 0 ? 'bottom' : rel === 1 ? 'left' : rel === 2 ? 'top' : 'right';
      map[pos] = { card: play.card, seatIndex: play.seatIndex };
    }
    return map;
  }, [state.currentTrick, state.mySeatIndex]);

  // Dynamic negative margin for fanned hand so 13 cards fit cleanly on 375px phone screens
  const handOverlapClass =
    state.myHand.length >= 11
      ? '-ml-[38px] sm:-ml-[28px]'
      : state.myHand.length >= 8
        ? '-ml-[30px] sm:-ml-[20px]'
        : state.myHand.length >= 5
          ? '-ml-[18px] sm:-ml-[10px]'
          : 'ml-1';

  const latestRound =
    state.roundHistory.length > 0
      ? state.roundHistory[state.roundHistory.length - 1]
      : null;

  return (
    <div className="h-[100dvh] w-full flex flex-col overflow-hidden">
      {/* Compact Top HUD (<= 52px tall for < 15% mobile sticky cap) */}
      <header className="shrink-0 h-12 sm:h-14 px-2.5 sm:px-6 border-b border-white/10 bg-[#082216]/90 backdrop-blur-md flex items-center justify-between gap-2 z-30">
        {/* Left: Back & Room Code */}
        <div className="flex items-center gap-1 min-w-0">
          <button
            type="button"
            onClick={onLeave}
            aria-label="Leave table"
            className="min-h-[44px] min-w-[44px] -ml-1 flex items-center justify-center rounded-xl text-[#C8DBD0] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={handleCopyCode}
            title="Copy table code"
            className="min-h-[40px] px-1.5 flex items-center gap-1 text-xs font-mono-num text-[#E6C57B] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>{state.roomCode}</span>
            {copiedCode ? (
              <Check className="w-3.5 h-3.5 text-[#6FE3A0]" />
            ) : (
              <Copy className="w-3 h-3 opacity-70" />
            )}
          </button>
        </div>

        {/* Center: Unboxed Metadata with typographic separators */}
        <div className="flex items-center gap-1.5 text-xs sm:text-sm text-[#DCE9E0] truncate">
          <span className="font-semibold text-white whitespace-nowrap">
            Hand {state.roundNumber}
          </span>
          <span aria-hidden="true" className="text-[#6F947E]">
            ·
          </span>
          {state.phase === 'passing' ? (
            <span className="text-[#E6C57B] font-medium whitespace-nowrap">
              {passDirectionLabel(state.passDirection)}
            </span>
          ) : state.heartsBroken ? (
            <span className="inline-flex items-center gap-1 text-[#F08A92] font-medium whitespace-nowrap">
              <SuitIcon suit="hearts" className="w-3 h-3" />
              Broken
            </span>
          ) : (
            <span className="text-[#9BB7A5] whitespace-nowrap">
              Trick {state.trickNumber}/13
            </span>
          )}
        </div>

        {/* Right: Sound, Scorecard, Rules */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'Unmute sounds' : 'Mute sounds'}
            className="min-h-[44px] min-w-[40px] sm:min-w-[44px] flex items-center justify-center rounded-xl text-[#C8DBD0] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setScorecardOpen(true)}
            aria-label="Open scorecard"
            className="min-h-[44px] min-w-[40px] sm:min-w-[44px] flex items-center justify-center rounded-xl text-[#C8DBD0] hover:text-white hover:bg-white/10 transition-colors xl:hidden cursor-pointer"
          >
            <Trophy className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onOpenRules}
            aria-label="How to play"
            className="min-h-[44px] min-w-[40px] sm:min-w-[44px] -mr-1 flex items-center justify-center rounded-xl text-[#C8DBD0] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Workspace: Table Arena + Optional Desktop Right Parlor Ledger */}
      <div className="flex-1 min-h-0 flex">
        {/* Card Table Main Area */}
        <div className="flex-1 min-w-0 flex flex-col justify-between px-2.5 sm:px-6 pt-2.5 sm:pt-4 pb-safe relative">
          {/* North Opponent (Top) */}
          <div className="flex justify-center shrink-0">
            <OpponentSeat
              seat={topSeat}
              position="top"
              isTurn={state.currentTurnSeat === topSeat.seatIndex}
              isTrickWinner={state.lastTrickWinner === topSeat.seatIndex}
              isPassing={isPassingPhase}
            />
          </div>

          {/* Middle Row: West — Trick Arena — East */}
          <div className="flex-1 min-h-0 grid grid-cols-[minmax(76px,auto)_1fr_minmax(76px,auto)] sm:grid-cols-[120px_1fr_120px] items-center gap-1 sm:gap-4 my-1">
            {/* West Opponent */}
            <div className="flex justify-start">
              <OpponentSeat
                seat={leftSeat}
                position="left"
                isTurn={state.currentTurnSeat === leftSeat.seatIndex}
                isTrickWinner={state.lastTrickWinner === leftSeat.seatIndex}
                isPassing={isPassingPhase}
              />
            </div>

            {/* Center Trick Zone */}
            <div className="relative h-full min-h-[155px] sm:min-h-[210px] flex flex-col items-center justify-center">
              {/* Subtle parlor table ring */}
              <div
                className="relative w-[178px] h-[162px] sm:w-[240px] sm:h-[210px] rounded-full border border-white/[0.08] bg-black/15 flex items-center justify-center"
                aria-label="Active trick area"
              >
                {/* Empty table state hint during passing */}
                {state.currentTrick.length === 0 && isPassingPhase && (
                  <div className="text-center px-4">
                    <p className="font-display text-base sm:text-lg font-semibold text-[#FFFDF9]">
                      {passDirectionLabel(state.passDirection)}
                    </p>
                    <p className="mt-1 text-xs text-[#B7CEBF]">
                      {hasSubmittedPass
                        ? 'Waiting for other seats…'
                        : `Select ${3 - selectedPassIds.length} more ${
                            3 - selectedPassIds.length === 1 ? 'card' : 'cards'
                          }`}
                    </p>
                  </div>
                )}

                {/* Played Cards positioned toward N / W / E / S */}
                <AnimatePresence>
                  {trickByPosition.top && (
                    <motion.div
                      key={trickByPosition.top.card.id}
                      initial={{ opacity: 0, y: -24, scale: 0.92 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.85 }}
                      transition={{ duration: 0.18 }}
                      className="absolute top-1.5 sm:top-2 z-10"
                    >
                      <PlayingCard
                        card={trickByPosition.top.card}
                        size="sm"
                        highlightWinner={
                          state.lastTrickWinner === trickByPosition.top.seatIndex
                        }
                      />
                    </motion.div>
                  )}

                  {trickByPosition.left && (
                    <motion.div
                      key={trickByPosition.left.card.id}
                      initial={{ opacity: 0, x: -24, scale: 0.92 }}
                      animate={{ opacity: 1, x: 0, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.85 }}
                      transition={{ duration: 0.18 }}
                      className="absolute left-2 sm:left-4 z-10 -rotate-3"
                    >
                      <PlayingCard
                        card={trickByPosition.left.card}
                        size="sm"
                        highlightWinner={
                          state.lastTrickWinner === trickByPosition.left.seatIndex
                        }
                      />
                    </motion.div>
                  )}

                  {trickByPosition.right && (
                    <motion.div
                      key={trickByPosition.right.card.id}
                      initial={{ opacity: 0, x: 24, scale: 0.92 }}
                      animate={{ opacity: 1, x: 0, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.85 }}
                      transition={{ duration: 0.18 }}
                      className="absolute right-2 sm:right-4 z-10 rotate-3"
                    >
                      <PlayingCard
                        card={trickByPosition.right.card}
                        size="sm"
                        highlightWinner={
                          state.lastTrickWinner === trickByPosition.right.seatIndex
                        }
                      />
                    </motion.div>
                  )}

                  {trickByPosition.bottom && (
                    <motion.div
                      key={trickByPosition.bottom.card.id}
                      initial={{ opacity: 0, y: 24, scale: 0.92 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.85 }}
                      transition={{ duration: 0.18 }}
                      className="absolute bottom-1.5 sm:bottom-2 z-20"
                    >
                      <PlayingCard
                        card={trickByPosition.bottom.card}
                        size="sm"
                        highlightWinner={
                          state.lastTrickWinner ===
                          trickByPosition.bottom.seatIndex
                        }
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Clean Single-Line Status Prompt below trick ring */}
              <p
                role="status"
                aria-live="polite"
                className={`mt-2 text-center text-xs sm:text-sm font-medium px-2 max-w-[260px] sm:max-w-sm truncate ${
                  isMyTurn ? 'text-[#E6C57B]' : 'text-[#CFE0D4]'
                }`}
              >
                {isMyTurn
                  ? state.currentTrick.length === 0
                    ? state.trickNumber === 1
                      ? 'Your turn — lead with 2♣'
                      : 'Your turn — lead any valid card'
                    : `Your turn — follow ${suitSymbol(state.currentTrick[0].card.suit)}`
                  : state.statusMessage}
              </p>
            </div>

            {/* East Opponent */}
            <div className="flex justify-end">
              <OpponentSeat
                seat={rightSeat}
                position="right"
                isTurn={state.currentTurnSeat === rightSeat.seatIndex}
                isTrickWinner={state.lastTrickWinner === rightSeat.seatIndex}
                isPassing={isPassingPhase}
              />
            </div>
          </div>

          {/* Bottom Thumb Zone: Contextual Action Bar + Fanned Hand + Self Bar */}
          <div className="shrink-0 flex flex-col items-center">
            {/* Contextual Action Button (Pass 3 Cards or Confirm Play) */}
            <div className="h-12 flex items-center justify-center mb-1.5 w-full max-w-xs">
              {isPassingPhase && !hasSubmittedPass ? (
                <button
                  type="button"
                  disabled={selectedPassIds.length !== 3}
                  onClick={handleConfirmPass}
                  className="w-full min-h-[44px] px-5 rounded-xl bg-[#D4A24C] hover:bg-[#E0B362] disabled:bg-[#193A2A] disabled:text-[#7E9E8B] disabled:cursor-not-allowed text-[#101C15] font-semibold text-sm shadow-lg shadow-black/25 active:scale-[0.98] transition-all cursor-pointer"
                >
                  {selectedPassIds.length === 3
                    ? `Confirm ${passDirectionLabel(state.passDirection)}`
                    : `Select ${3 - selectedPassIds.length} more to pass`}
                </button>
              ) : isMyTurn && previewCard ? (
                <button
                  type="button"
                  onClick={handleConfirmPlay}
                  className="w-full min-h-[44px] px-5 rounded-xl bg-[#D4A24C] hover:bg-[#E0B362] text-[#101C15] font-semibold text-sm shadow-lg shadow-black/25 active:scale-[0.98] transition-all cursor-pointer"
                >
                  Play {formatRank(previewCard.rank)}
                  {suitSymbol(previewCard.suit)}
                </button>
              ) : isMyTurn ? (
                <span className="text-xs text-[#C7DACD]">
                  Tap a card to preview, tap again to play
                </span>
              ) : mySeat.lastReaction ? (
                <span className="text-xs font-medium text-[#E6C57B]">
                  You: &ldquo;{mySeat.lastReaction.text}&rdquo;
                </span>
              ) : null}
            </div>

            {/* Player Fanned Hand */}
            <div
              className="w-full flex items-end justify-center pt-5 pb-2 px-2 overflow-visible min-h-[124px] sm:min-h-[144px]"
              aria-label="Your hand"
            >
              <div className="flex items-end justify-center max-w-full">
                {state.myHand.map((card, idx) => {
                  const isSelected = isPassingPhase
                    ? selectedPassIds.includes(card.id)
                    : previewCardId === card.id;
                  const canTap = isPassingPhase
                    ? !hasSubmittedPass
                    : isMyTurn && validSet.has(card.id);
                  const isDimmed =
                    state.phase === 'playing' && isMyTurn && !validSet.has(card.id);

                  // Subtle natural hand arc on sm+ and mobile
                  const center = (state.myHand.length - 1) / 2;
                  const offset = idx - center;
                  const rotDeg =
                    state.myHand.length > 3
                      ? Math.max(-7, Math.min(7, offset * 1.15))
                      : 0;

                  return (
                    <div
                      key={card.id}
                      style={{
                        transform: isSelected
                          ? undefined
                          : `rotate(${rotDeg}deg)`,
                        zIndex: isSelected ? 40 : idx + 1,
                      }}
                      className={`${idx === 0 ? '' : handOverlapClass} transition-all duration-150`}
                    >
                      <PlayingCard
                        card={card}
                        size="md"
                        interactive={true}
                        selected={isSelected}
                        received={receivedSet.has(card.id)}
                        disabled={isDimmed || (!canTap && isPassingPhase)}
                        onClick={() => handleCardTap(card)}
                        className={isDimmed ? 'translate-y-2' : ''}
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Self Info & Quick Reactions Strip */}
            <div className="w-full max-w-xl flex items-center justify-between gap-3 pt-1.5 border-t border-white/10">
              <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
                <span className="font-semibold text-[#FFFDF9] truncate">
                  {mySeat.name}
                </span>
                <span aria-hidden="true" className="text-[#6F947E]">
                  ·
                </span>
                <span className="font-mono-num text-[#E6C57B] whitespace-nowrap">
                  {mySeat.totalScore} pts
                </span>
                {mySeat.handPoints > 0 && (
                  <>
                    <span aria-hidden="true" className="text-[#6F947E]">
                      ·
                    </span>
                    <span className="font-mono-num text-[#F18B94] whitespace-nowrap">
                      +{mySeat.handPoints} hand
                    </span>
                  </>
                )}
              </div>

              {/* Quick Reaction Popover Trigger */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setReactionsOpen((v) => !v)}
                  aria-label="Send quick reaction"
                  className="min-h-[40px] px-2.5 rounded-lg text-xs font-medium text-[#CFE0D4] hover:text-white hover:bg-white/10 flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>React</span>
                </button>

                {reactionsOpen && (
                  <div className="absolute bottom-11 right-0 z-40 w-40 rounded-xl bg-[#102B1F] border border-[#2C5340] shadow-xl p-1.5 space-y-1">
                    {QUICK_REACTIONS.map((text) => (
                      <button
                        key={text}
                        type="button"
                        onClick={() => {
                          onSendReaction(text);
                          setReactionsOpen(false);
                        }}
                        className="w-full min-h-[38px] px-3 rounded-lg text-left text-xs font-medium text-[#F5F1E8] hover:bg-[#1A4A34] transition-colors cursor-pointer"
                      >
                        {text}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Desktop Companion Parlor Ledger (xl+ viewports) */}
        <aside className="hidden xl:flex flex-col w-80 shrink-0 border-l border-white/10 bg-[#0A2519]/90 p-5 overflow-y-auto">
          <div className="mb-4 pb-3 border-b border-[#1E4030]">
            <h2 className="font-display text-lg font-semibold text-[#FFFDF9]">
              Parlor Ledger
            </h2>
            <p className="text-xs text-[#9BB7A5] mt-0.5">
              Table {state.roomCode} · Lowest score wins
            </p>
          </div>
          <ScorecardContent state={state} />
        </aside>
      </div>

      {/* Round Summary & Game Over Overlay */}
      {(state.phase === 'round_summary' || state.phase === 'game_over') && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-md max-h-[88dvh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-[#102B1F] border border-[#2B523F] text-[#F5F1E8] shadow-2xl p-5 sm:p-6 pb-safe">
            <div className="sm:hidden w-10 h-1.5 bg-[#365C49] rounded-full mx-auto mb-4" />

            <div className="text-center">
              <p className="text-xs font-medium text-[#E6C57B]">
                {state.phase === 'game_over'
                  ? `Match Complete · ${state.roundNumber} Hands`
                  : `Hand ${state.roundNumber} Complete`}
              </p>
              <h2 className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-[#FFFDF9]">
                {state.phase === 'game_over'
                  ? state.winners.includes(state.mySeatIndex)
                    ? 'You Won the Table!'
                    : `${state.winners.map((w) => state.seats[w].name).join(' & ')} Wins`
                  : latestRound?.shotMoonSeat !== null &&
                      latestRound?.shotMoonSeat !== undefined
                    ? `${state.seats[latestRound.shotMoonSeat].name} Shot the Moon!`
                    : 'Hand Tally'}
              </h2>
              {latestRound?.shotMoonSeat !== null &&
                latestRound?.shotMoonSeat !== undefined && (
                  <p className="mt-1.5 text-sm text-[#A5E8BE]">
                    All 26 points captured — opponents each take +26.
                  </p>
                )}
            </div>

            {/* Standings Table */}
            <div className="mt-5 divide-y divide-[#1E4030] border-y border-[#1E4030]">
              {[...state.seats]
                .sort((a, b) => a.totalScore - b.totalScore)
                .map((seat, idx) => {
                  const roundDelta = latestRound
                    ? latestRound.scores[seat.seatIndex]
                    : 0;
                  const isWinner =
                    state.phase === 'game_over' &&
                    state.winners.includes(seat.seatIndex);
                  return (
                    <div
                      key={seat.seatIndex}
                      className="py-3 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="font-mono-num text-xs text-[#8BA996] w-4">
                          {idx + 1}.
                        </span>
                        <span
                          className={`text-sm font-semibold truncate ${
                            isWinner || seat.seatIndex === state.mySeatIndex
                              ? 'text-[#E6C57B]'
                              : 'text-[#FFFDF9]'
                          }`}
                        >
                          {seat.name}
                          {seat.seatIndex === state.mySeatIndex ? ' (You)' : ''}
                        </span>
                      </div>
                      <div className="flex items-baseline gap-3 font-mono-num shrink-0">
                        <span
                          className={`text-xs ${
                            roundDelta === 0
                              ? 'text-[#6FE3A0]'
                              : roundDelta >= 13
                                ? 'text-[#F08A92]'
                                : 'text-[#A9C2B2]'
                          }`}
                        >
                          +{roundDelta}
                        </span>
                        <span className="text-base font-semibold text-white w-10 text-right">
                          {seat.totalScore}
                        </span>
                      </div>
                    </div>
                  );
                })}
            </div>

            <div className="mt-5 space-y-2.5">
              {state.phase === 'game_over' ? (
                <button
                  type="button"
                  onClick={onPlayAgain}
                  className="w-full min-h-[50px] rounded-xl bg-[#D4A24C] hover:bg-[#E0B362] text-[#101C15] font-semibold text-base flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  Play Again
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onNextRound}
                  className="w-full min-h-[50px] rounded-xl bg-[#D4A24C] hover:bg-[#E0B362] text-[#101C15] font-semibold text-base active:scale-[0.98] transition-all cursor-pointer"
                >
                  Deal Hand {state.roundNumber + 1}
                </button>
              )}

              <button
                type="button"
                onClick={onLeave}
                className="w-full min-h-[44px] rounded-xl text-sm font-medium text-[#B8CEC0] hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
              >
                Return to Home
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Scorecard Bottom Sheet */}
      <ScorecardSheet
        open={scorecardOpen}
        onClose={() => setScorecardOpen(false)}
        state={state}
      />
    </div>
  );
}
