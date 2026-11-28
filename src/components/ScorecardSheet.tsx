import { X } from 'lucide-react';
import { type ClientGameState, passDirectionLabel } from '../shared/hearts';

interface ScorecardContentProps {
  state: ClientGameState;
}

export function ScorecardContent({ state }: ScorecardContentProps) {
  const sortedStandings = [...state.seats].sort(
    (a, b) => a.totalScore - b.totalScore
  );

  return (
    <div className="space-y-5">
      {/* Standings summary */}
      <div>
        <div className="flex items-baseline justify-between mb-3">
          <h3 className="text-sm font-semibold text-[#E6C57B]">Standings</h3>
          <span className="text-xs text-[#9BB7A5] font-mono-num">
            Target {state.targetScore} pts
          </span>
        </div>

        <div className="divide-y divide-[#1E4030]">
          {sortedStandings.map((seat, idx) => {
            const isMe = seat.seatIndex === state.mySeatIndex;
            const progress = Math.min(
              100,
              Math.round((seat.totalScore / state.targetScore) * 100)
            );
            return (
              <div key={seat.seatIndex} className="py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono-num text-xs text-[#8BA996] w-4">
                      {idx + 1}.
                    </span>
                    <span
                      className={`text-sm font-medium truncate ${
                        isMe ? 'text-[#E6C57B]' : 'text-[#F5F1E8]'
                      }`}
                    >
                      {seat.name}
                      {isMe ? ' (You)' : ''}
                    </span>
                    {seat.isBot && (
                      <span className="text-xs text-[#8BA996]">· Bot</span>
                    )}
                  </div>
                  <div className="flex items-baseline gap-2 shrink-0">
                    {state.phase !== 'lobby' && seat.handPoints > 0 && (
                      <span className="font-mono-num text-xs text-[#E87A84]">
                        +{seat.handPoints}
                      </span>
                    )}
                    <span className="font-mono-num text-base font-semibold text-white">
                      {seat.totalScore}
                    </span>
                  </div>
                </div>
                <div className="mt-1.5 h-1 w-full rounded-full bg-[#193829] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      progress >= 80 ? 'bg-[#D64550]' : 'bg-[#D4A24C]'
                    }`}
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Hand-by-Hand Ledger */}
      <div className="pt-4 border-t border-[#1E4030]">
        <h3 className="text-sm font-semibold text-[#E6C57B] mb-2.5">
          Hand Ledger
        </h3>
        {state.roundHistory.length === 0 ? (
          <p className="text-sm text-[#8BA996]">
            Scores appear here after Hand 1 finishes.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#1E4030] text-xs text-[#8BA996]">
                  <th className="py-2 pr-2 font-medium">Hand</th>
                  {state.seats.map((seat) => (
                    <th
                      key={seat.seatIndex}
                      className={`py-2 px-1.5 text-right font-medium truncate max-w-[68px] ${
                        seat.seatIndex === state.mySeatIndex
                          ? 'text-[#E6C57B]'
                          : ''
                      }`}
                    >
                      {seat.name.slice(0, 7)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#183526] text-sm font-mono-num">
                {state.roundHistory.map((entry) => (
                  <tr key={entry.roundNumber}>
                    <td className="py-2 pr-2 text-xs text-[#9BB7A5] font-sans whitespace-nowrap">
                      #{entry.roundNumber} · {passDirectionLabel(entry.passDirection).replace('Pass ', '')}
                    </td>
                    {entry.scores.map((pts, sIdx) => (
                      <td
                        key={sIdx}
                        className={`py-2 px-1.5 text-right ${
                          entry.shotMoonSeat === sIdx
                            ? 'text-[#6FE3A0] font-semibold'
                            : pts >= 13
                              ? 'text-[#F08A92]'
                              : 'text-[#E8EFEA]'
                        }`}
                      >
                        {pts}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

interface ScorecardSheetProps {
  open: boolean;
  onClose: () => void;
  state: ClientGameState;
}

export function ScorecardSheet({ open, onClose, state }: ScorecardSheetProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="scorecard-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md max-h-[84dvh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-[#102B1F] border border-[#2A4D3B] text-[#F5F1E8] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1.5 bg-[#365C49] rounded-full mx-auto mt-3" />

        <div className="flex items-center justify-between px-5 py-4 border-b border-[#1E4030]">
          <div>
            <h2
              id="scorecard-title"
              className="font-display text-xl font-semibold text-[#FFFDF9]"
            >
              Scorecard
            </h2>
            <p className="text-xs text-[#9BB7A5] mt-0.5">
              Table {state.roomCode} · Lowest score wins
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close scorecard"
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-[#B9CDBF] hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 py-5 pb-safe">
          <ScorecardContent state={state} />
        </div>
      </div>
    </div>
  );
}
