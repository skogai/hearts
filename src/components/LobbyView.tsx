import { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  HelpCircle,
  Play,
  Share2,
  User,
} from 'lucide-react';
import type { ClientGameState } from '../shared/hearts';

interface LobbyViewProps {
  state: ClientGameState;
  onStartGame: () => void;
  onLeave: () => void;
  onOpenRules: () => void;
}

export function LobbyView({
  state,
  onStartGame,
  onLeave,
  onOpenRules,
}: LobbyViewProps) {
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);

  const me = state.seats[state.mySeatIndex];
  const humanCount = state.seats.filter((s) => s.playerId !== null).length;
  const botFillCount = 4 - humanCount;

  const getInviteUrl = () => {
    const url = new URL(window.location.href);
    url.searchParams.set('room', state.roomCode);
    return url.toString();
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(state.roomCode);
      setCopied('code');
      setTimeout(() => setCopied(null), 2000);
    } catch {
      // Fallback ignored
    }
  };

  const handleShareInvite = async () => {
    const inviteUrl = getInviteUrl();
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Join my Hearts Club table',
          text: `Join table ${state.roomCode} for a game of Hearts.`,
          url: inviteUrl,
        });
        return;
      } catch {
        // User cancelled share; fall through to copy
      }
    }
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied('link');
      setTimeout(() => setCopied(null), 2200);
    } catch {
      // ignore
    }
  };

  return (
    <div className="min-h-[100dvh] flex flex-col">
      {/* Compact top bar */}
      <header className="sticky top-0 z-20 flex items-center justify-between px-4 sm:px-8 h-14 border-b border-white/10 bg-[#0A271A]/85 backdrop-blur-md pt-safe">
        <button
          type="button"
          onClick={onLeave}
          className="min-h-[44px] -ml-2 px-2 flex items-center gap-1.5 text-sm font-medium text-[#CFE0D4] hover:text-white transition-colors whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
          Leave
        </button>

        <span className="font-display text-base font-semibold text-[#FFFDF9] truncate">
          Waiting Table
        </span>

        <button
          type="button"
          onClick={onOpenRules}
          aria-label="How to play"
          className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-[#CFE0D4] hover:text-white hover:bg-white/10 transition-colors"
        >
          <HelpCircle className="w-5 h-5" />
        </button>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-8 py-6 sm:py-10 flex flex-col lg:grid lg:grid-cols-12 lg:gap-10 gap-6">
        {/* Invite Code Column */}
        <section className="lg:col-span-5 flex flex-col justify-between bg-[#0E2E20]/90 border border-[#244A37] rounded-2xl p-5 sm:p-6">
          <div>
            <p className="text-xs font-medium text-[#9BB7A5]">
              Table Code · Play to {state.targetScore} pts ·{' '}
              {state.isPublic ? 'Public' : 'Private'}
            </p>
            <div className="mt-3 flex items-center justify-between gap-3">
              <span className="font-mono-num text-4xl sm:text-5xl font-semibold tracking-[0.18em] text-[#FFFDF9]">
                {state.roomCode}
              </span>
              <button
                type="button"
                onClick={handleCopyCode}
                className="min-h-[44px] px-3.5 rounded-xl bg-white/10 hover:bg-white/15 text-sm font-medium text-[#F5F1E8] flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                {copied === 'code' ? (
                  <>
                    <Check className="w-4 h-4 text-[#6FE3A0]" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    Copy
                  </>
                )}
              </button>
            </div>
            <p className="mt-3 text-sm text-[#B8CEC0] leading-relaxed">
              Share this code or invite link with friends on their phones. Up to 4
              people can join before the deal.
            </p>
          </div>

          <button
            type="button"
            onClick={handleShareInvite}
            className="mt-5 w-full min-h-[48px] rounded-xl border border-[#34614B] bg-[#153D2B] hover:bg-[#1A4B35] text-[#FFFDF9] font-medium text-sm flex items-center justify-center gap-2 transition-colors active:scale-[0.98]"
          >
            {copied === 'link' ? (
              <>
                <Check className="w-4 h-4 text-[#6FE3A0]" />
                Invite Link Copied
              </>
            ) : (
              <>
                <Share2 className="w-4 h-4 text-[#D4A24C]" />
                Share Invite Link
              </>
            )}
          </button>
        </section>

        {/* Seats Column */}
        <section className="lg:col-span-7 flex flex-col justify-between bg-[#0E2E20]/90 border border-[#244A37] rounded-2xl p-5 sm:p-6">
          <div>
            <div className="flex items-baseline justify-between mb-4">
              <h2 className="font-display text-xl font-semibold text-[#FFFDF9]">
                Table Seats
              </h2>
              <span className="text-sm font-mono-num text-[#9BB7A5]">
                {humanCount} / 4 seated
              </span>
            </div>

            <div className="divide-y divide-[#1E4030]">
              {state.seats.map((seat) => {
                const isOccupied = seat.playerId !== null;
                const isMe = seat.seatIndex === state.mySeatIndex;
                return (
                  <div
                    key={seat.seatIndex}
                    className="py-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                          isOccupied
                            ? 'bg-[#1D4B36] text-[#E6C57B]'
                            : 'bg-[#123324] text-[#5B7D69] border border-dashed border-[#2C5440]'
                        }`}
                      >
                        <User className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p
                          className={`text-sm font-semibold truncate ${
                            isOccupied ? 'text-[#FFFDF9]' : 'text-[#7F9E8B]'
                          }`}
                        >
                          {isOccupied ? seat.name : `Open Seat ${seat.seatIndex + 1}`}
                        </p>
                        <p className="text-xs text-[#9BB7A5]">
                          {isOccupied
                            ? [
                                isMe ? 'You' : 'Player',
                                seat.isHost ? 'Host' : null,
                                !seat.isConnected ? 'Reconnecting' : 'Ready',
                              ]
                                .filter(Boolean)
                                .join(' · ')
                            : 'Waiting for friend or bot fill'}
                        </p>
                      </div>
                    </div>

                    <span className="text-xs font-mono-num text-[#8BA996] shrink-0">
                      Seat {seat.seatIndex + 1}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-[#1E4030]">
            {me.isHost ? (
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={onStartGame}
                  className="w-full min-h-[50px] rounded-xl bg-[#D4A24C] hover:bg-[#E0B362] text-[#101C15] font-semibold text-base flex items-center justify-center gap-2 shadow-lg shadow-black/25 active:scale-[0.98] transition-all"
                >
                  <Play className="w-4 h-4 fill-current" />
                  {botFillCount > 0
                    ? `Deal Cards (+${botFillCount} ${botFillCount === 1 ? 'Bot' : 'Bots'})`
                    : 'Deal Opening Hand'}
                </button>
                {botFillCount > 0 && (
                  <p className="text-xs text-center text-[#9BB7A5]">
                    Friends can still join using code{' '}
                    <span className="font-mono-num text-[#E6C57B]">{state.roomCode}</span>{' '}
                    to take over a bot seat anytime.
                  </p>
                )}
              </div>
            ) : (
              <p className="text-sm text-center text-[#B8CEC0] py-2">
                Waiting for the table host to deal the opening hand…
              </p>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
