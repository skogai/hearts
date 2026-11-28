import { useState } from 'react';
import { X } from 'lucide-react';
import { useHeartsSocket } from './hooks/useHeartsSocket';
import { TableBackdrop } from './components/TableBackdrop';
import { HomeScreen } from './components/HomeScreen';
import { LobbyView } from './components/LobbyView';
import { GameTable } from './components/GameTable';
import { RulesSheet } from './components/RulesSheet';

export default function App() {
  const {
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
  } = useHeartsSocket();

  const [rulesOpen, setRulesOpen] = useState(false);

  return (
    <div className="relative min-h-[100dvh] w-full text-[#F5F1E8]">
      <TableBackdrop />

      {/* Transient Error Banner */}
      {errorMessage && (
        <div
          role="alert"
          className="fixed top-16 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-md rounded-xl bg-[#42151B] border border-[#B94A57] text-[#FDECEF] px-4 py-3 shadow-xl flex items-center justify-between gap-3"
        >
          <span className="text-sm font-medium">{errorMessage}</span>
          <button
            type="button"
            onClick={clearError}
            aria-label="Dismiss error"
            className="min-h-[36px] min-w-[36px] -mr-1.5 flex items-center justify-center rounded-lg hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {!gameState ? (
        <HomeScreen
          playerName={playerName}
          onChangeName={setPlayerName}
          inviteCodeFromUrl={inviteCodeFromUrl}
          publicRooms={publicRooms}
          connectionState={connectionState}
          onQuickPlay={(name, target) => createRoom(name, target, false, true)}
          onCreateRoom={(name, target, isPublic) =>
            createRoom(name, target, isPublic, false)
          }
          onJoinRoom={joinRoom}
          onRefreshRooms={refreshRooms}
          onOpenRules={() => setRulesOpen(true)}
        />
      ) : gameState.phase === 'lobby' ? (
        <LobbyView
          state={gameState}
          onStartGame={startGame}
          onLeave={leaveRoom}
          onOpenRules={() => setRulesOpen(true)}
        />
      ) : (
        <GameTable
          state={gameState}
          onSubmitPass={submitPass}
          onPlayCard={playCard}
          onNextRound={nextRound}
          onPlayAgain={playAgain}
          onSendReaction={sendReaction}
          onLeave={leaveRoom}
          onOpenRules={() => setRulesOpen(true)}
        />
      )}

      <RulesSheet open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </div>
  );
}
