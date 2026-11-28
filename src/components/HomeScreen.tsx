import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Play,
  RefreshCw,
  Users,
} from 'lucide-react';
import type { PublicRoomSummary } from '../shared/hearts';
import { PlayingCard } from './PlayingCard';

interface HomeScreenProps {
  playerName: string;
  onChangeName: (name: string) => void;
  inviteCodeFromUrl: string | null;
  publicRooms: PublicRoomSummary[];
  connectionState: 'connecting' | 'connected' | 'reconnecting';
  onQuickPlay: (name: string, targetScore: number) => void;
  onCreateRoom: (name: string, targetScore: number, isPublic: boolean) => void;
  onJoinRoom: (roomCode: string, name: string) => void;
  onRefreshRooms: () => void;
  onOpenRules: () => void;
}

const PREVIEW_CARDS = [
  { id: 'hearts-14', suit: 'hearts' as const, rank: 14 as const },
  { id: 'spades-12', suit: 'spades' as const, rank: 12 as const },
  { id: 'clubs-2', suit: 'clubs' as const, rank: 2 as const },
];

export function HomeScreen({
  playerName,
  onChangeName,
  inviteCodeFromUrl,
  publicRooms,
  connectionState,
  onQuickPlay,
  onCreateRoom,
  onJoinRoom,
  onRefreshRooms,
  onOpenRules,
}: HomeScreenProps) {
  const [nameInput, setNameInput] = useState(playerName);
  const [joinCode, setJoinCode] = useState(inviteCodeFromUrl ?? '');
  const [targetScore, setTargetScore] = useState<50 | 100>(100);
  const [isPublic, setIsPublic] = useState(true);
  const [activeTab, setActiveTab] = useState<'play' | 'join'>(
    inviteCodeFromUrl ? 'join' : 'play'
  );

  useEffect(() => {
    setNameInput(playerName);
  }, [playerName]);

  const effectiveName = nameInput.trim() || 'Player';

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (joinCode.trim().length < 3) return;
    onJoinRoom(joinCode, effectiveName);
  };

  return (
    <div className="min-h-[100dvh] flex flex-col">
      {/* Clean 3-zone Top Bar */}
      <header className="sticky top-0 z-20 flex items-center justify-between gap-6 px-4 sm:px-8 h-14 border-b border-white/10 bg-[#0A271A]/85 backdrop-blur-md pt-safe">
        <span className="font-display text-lg font-semibold tracking-tight text-[#FFFDF9] whitespace-nowrap shrink-0">
          Hearts Club
        </span>

        <nav className="hidden sm:flex items-center gap-6 text-sm font-medium text-[#CFE0D4]">
          <button
            type="button"
            onClick={onOpenRules}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Rules
          </button>
          <button
            type="button"
            onClick={onRefreshRooms}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Open Tables
          </button>
        </nav>

        <button
          type="button"
          onClick={onOpenRules}
          className="min-h-[44px] px-3 text-sm font-medium text-[#E6C57B] hover:text-[#F3DA9B] flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 sm:hidden"
        >
          <BookOpen className="w-4 h-4" />
          Rules
        </button>

        <button
          type="button"
          onClick={() => onQuickPlay(effectiveName, targetScore)}
          className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-xs font-semibold rounded-lg bg-[#D4A24C] text-[#101C15] hover:bg-[#E0B362] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Quick Match
        </button>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-8 py-6 sm:py-10 pb-10">
        {/* Invite Link Banner if user arrived via ?room=XXXX */}
        {inviteCodeFromUrl && (
          <div className="mb-6 rounded-2xl bg-[#143D2B] border border-[#D4A24C]/55 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-[#E6C57B]">
                Table Invitation
              </p>
              <p className="mt-0.5 text-base font-semibold text-white">
                You were invited to Table{' '}
                <span className="font-mono-num tracking-wider text-[#E6C57B]">
                  {inviteCodeFromUrl}
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => onJoinRoom(inviteCodeFromUrl, effectiveName)}
              className="min-h-[48px] px-5 rounded-xl bg-[#D4A24C] hover:bg-[#E0B362] text-[#101C15] font-semibold text-sm flex items-center justify-center gap-2 whitespace-nowrap shrink-0 active:scale-[0.98] transition-all cursor-pointer"
            >
              Take a Seat
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Hero Strip */}
        <div className="flex flex-col lg:grid lg:grid-cols-12 lg:gap-10 gap-6 items-start">
          {/* Left Column: Brand Intro + Player Name + Host/Play Actions */}
          <section className="w-full lg:col-span-7 space-y-6">
            <div className="flex items-center justify-between gap-4">
              <div className="max-w-md">
                <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-semibold leading-[1.12] tracking-tight text-[#FFFDF9] [text-wrap:balance]">
                  Classic Hearts, built for your phone.
                </h1>
                <p className="mt-2.5 text-[15px] text-[#C2D6C8] leading-relaxed">
                  Play real-time tables with friends using a 4-letter code, or deal an
                  instant hand with smart parlor bots.
                </p>
              </div>

              {/* Decorative 3-card fan on sm+ */}
              <div
                className="hidden sm:flex items-center -space-x-7 pr-2 pt-2 shrink-0"
                aria-hidden="true"
              >
                <div className="-rotate-12 translate-y-1">
                  <PlayingCard card={PREVIEW_CARDS[2]} size="sm" />
                </div>
                <div className="z-10 -translate-y-1">
                  <PlayingCard card={PREVIEW_CARDS[1]} size="sm" />
                </div>
                <div className="rotate-12 translate-y-1">
                  <PlayingCard card={PREVIEW_CARDS[0]} size="sm" />
                </div>
              </div>
            </div>

            {/* Mobile Tab Switcher (Play/Host vs Join) */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#0D2B1E] border border-[#214533] lg:hidden">
              <button
                type="button"
                onClick={() => setActiveTab('play')}
                className={`min-h-[44px] rounded-lg text-sm font-semibold transition-colors ${
                  activeTab === 'play'
                    ? 'bg-[#1A4A34] text-[#FFFDF9] shadow-sm'
                    : 'text-[#9BB7A5] hover:text-white'
                }`}
              >
                New Table
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('join');
                  onRefreshRooms();
                }}
                className={`min-h-[44px] rounded-lg text-sm font-semibold transition-colors ${
                  activeTab === 'join'
                    ? 'bg-[#1A4A34] text-[#FFFDF9] shadow-sm'
                    : 'text-[#9BB7A5] hover:text-white'
                }`}
              >
                Join Table{publicRooms.length > 0 ? ` (${publicRooms.length})` : ''}
              </button>
            </div>

            {/* Player Name & Primary Play Card */}
            <div
              className={`rounded-2xl bg-[#0E2E20]/90 border border-[#244A37] p-5 sm:p-6 space-y-5 ${
                activeTab === 'join' ? 'hidden lg:block' : 'block'
              }`}
            >
              <div>
                <label
                  htmlFor="player-name-input"
                  className="block text-xs font-medium text-[#A9C2B2] mb-1.5"
                >
                  Your Name at the Table
                </label>
                <input
                  id="player-name-input"
                  type="text"
                  maxLength={18}
                  value={nameInput}
                  onChange={(e) => {
                    setNameInput(e.target.value);
                    onChangeName(e.target.value);
                  }}
                  placeholder="Enter your name"
                  className="w-full min-h-[48px] px-4 rounded-xl bg-[#082015] border border-[#2A533E] text-[#FFFDF9] placeholder-[#6B8B77] text-base focus:outline-none focus:border-[#D4A24C] focus:ring-1 focus:ring-[#D4A24C] transition-colors"
                />
              </div>

              {/* Match Options */}
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <span className="block text-xs font-medium text-[#A9C2B2] mb-1.5">
                    Target Score
                  </span>
                  <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#082015] border border-[#214533]">
                    {([50, 100] as const).map((pts) => (
                      <button
                        key={pts}
                        type="button"
                        onClick={() => setTargetScore(pts)}
                        className={`min-h-[40px] rounded-lg text-xs font-mono-num font-semibold transition-colors cursor-pointer ${
                          targetScore === pts
                            ? 'bg-[#1A4A34] text-[#FFFDF9]'
                            : 'text-[#8BA996] hover:text-white'
                        }`}
                      >
                        {pts} pts
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-medium text-[#A9C2B2] mb-1.5">
                    Table Visibility
                  </span>
                  <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#082015] border border-[#214533]">
                    <button
                      type="button"
                      onClick={() => setIsPublic(true)}
                      className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        isPublic
                          ? 'bg-[#1A4A34] text-[#FFFDF9]'
                          : 'text-[#8BA996] hover:text-white'
                      }`}
                    >
                      Public
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsPublic(false)}
                      className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        !isPublic
                          ? 'bg-[#1A4A34] text-[#FFFDF9]'
                          : 'text-[#8BA996] hover:text-white'
                      }`}
                    >
                      Private
                    </button>
                  </div>
                </div>
              </div>

              {/* Primary & Secondary CTAs */}
              <div className="space-y-3 pt-2">
                <button
                  type="button"
                  onClick={() => onCreateRoom(effectiveName, targetScore, isPublic)}
                  className="w-full min-h-[52px] rounded-xl bg-[#D4A24C] hover:bg-[#E0B362] text-[#101C15] font-semibold text-base flex items-center justify-center gap-2 shadow-lg shadow-black/25 active:scale-[0.98] transition-all cursor-pointer"
                >
                  <Users className="w-4 h-4" />
                  Create Multiplayer Table
                </button>

                <button
                  type="button"
                  onClick={() => onQuickPlay(effectiveName, targetScore)}
                  className="w-full min-h-[48px] rounded-xl border border-[#34614B] bg-[#143B29] hover:bg-[#194933] text-[#FFFDF9] font-medium text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer"
                >
                  <Play className="w-4 h-4 text-[#D4A24C] fill-current" />
                  Play Now vs 3 Bots
                </button>
              </div>
            </div>
          </section>

          {/* Right Column: Join by Code + Live Open Tables */}
          <section
            className={`w-full lg:col-span-5 rounded-2xl bg-[#0E2E20]/90 border border-[#244A37] p-5 sm:p-6 space-y-6 ${
              activeTab === 'play' ? 'hidden lg:block' : 'block'
            }`}
          >
            {/* Mobile name input inside Join tab if needed */}
            <div className="lg:hidden">
              <label
                htmlFor="join-name-input"
                className="block text-xs font-medium text-[#A9C2B2] mb-1.5"
              >
                Your Name
              </label>
              <input
                id="join-name-input"
                type="text"
                maxLength={18}
                value={nameInput}
                onChange={(e) => {
                  setNameInput(e.target.value);
                  onChangeName(e.target.value);
                }}
                placeholder="Enter your name"
                className="w-full min-h-[46px] px-4 rounded-xl bg-[#082015] border border-[#2A533E] text-[#FFFDF9] placeholder-[#6B8B77] text-base focus:outline-none focus:border-[#D4A24C]"
              />
            </div>

            {/* Join by 4-letter code */}
            <form onSubmit={handleJoinSubmit} className="space-y-2.5">
              <label
                htmlFor="room-code-input"
                className="block text-sm font-semibold text-[#FFFDF9]"
              >
                Join with Table Code
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="room-code-input"
                  type="text"
                  maxLength={6}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="A4K9"
                  autoCapitalize="characters"
                  autoCorrect="off"
                  spellCheck={false}
                  className="flex-1 min-h-[48px] px-4 rounded-xl bg-[#082015] border border-[#2A533E] font-mono-num text-lg tracking-[0.2em] uppercase text-[#FFFDF9] placeholder-[#5B7D69] focus:outline-none focus:border-[#D4A24C]"
                />
                <button
                  type="submit"
                  disabled={joinCode.trim().length < 3}
                  className="min-h-[48px] px-5 rounded-xl bg-[#1E533B] hover:bg-[#256347] disabled:opacity-45 disabled:cursor-not-allowed text-[#FFFDF9] font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Join
                </button>
              </div>
            </form>

            {/* Open Public Tables */}
            <div className="pt-4 border-t border-[#1E4030]">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold text-[#FFFDF9]">
                  Open Tables
                </h2>
                <button
                  type="button"
                  onClick={onRefreshRooms}
                  aria-label="Refresh open tables"
                  className="min-h-[40px] px-2.5 -mr-2 rounded-lg text-xs font-medium text-[#A9C2B2] hover:text-white hover:bg-white/5 flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Refresh
                </button>
              </div>

              {publicRooms.length === 0 ? (
                <p className="text-sm text-[#8BA996] py-4 leading-relaxed">
                  No open public tables right now. Create a multiplayer table and
                  share your 4-letter code with friends.
                </p>
              ) : (
                <div className="divide-y divide-[#1E4030]">
                  {publicRooms.map((room) => (
                    <button
                      key={room.roomCode}
                      type="button"
                      onClick={() => onJoinRoom(room.roomCode, effectiveName)}
                      className="w-full min-h-[58px] py-2.5 flex items-center justify-between gap-3 text-left hover:bg-white/[0.04] -mx-2 px-2 rounded-xl transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#FFFDF9] truncate">
                          {room.hostName}&apos;s Table
                        </p>
                        <p className="text-xs text-[#9BB7A5] mt-0.5">
                          <span className="font-mono-num text-[#E6C57B]">
                            {room.roomCode}
                          </span>{' '}
                          · {room.humanCount} seated · {room.openSeats}{' '}
                          {room.openSeats === 1 ? 'open' : 'open'} · {room.targetScore} pts
                        </p>
                      </div>
                      <span className="text-xs font-semibold text-[#E6C57B] flex items-center gap-1 shrink-0">
                        Join
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Quiet connection alert only when reconnecting */}
        {connectionState === 'reconnecting' && (
          <p className="mt-6 text-center text-xs text-[#E6C57B]">
            Reconnecting to parlor server…
          </p>
        )}
      </main>
    </div>
  );
}
