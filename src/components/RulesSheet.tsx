import { X } from 'lucide-react';
import { SuitIcon } from './PlayingCard';

interface RulesSheetProps {
  open: boolean;
  onClose: () => void;
}

export function RulesSheet({ open, onClose }: RulesSheetProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rules-sheet-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[86dvh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-[#102B1F] border border-[#2A4D3B] text-[#F5F1E8] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1.5 bg-[#365C49] rounded-full mx-auto mt-3" />

        <div className="flex items-center justify-between px-5 py-4 border-b border-[#1E4030]">
          <h2 id="rules-sheet-title" className="font-display text-xl font-semibold text-[#FFFDF9]">
            How to Play Hearts
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close rules"
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-[#B9CDBF] hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 py-5 space-y-5 text-[15px] leading-relaxed text-[#D7E3DA]">
          <section>
            <h3 className="text-sm font-semibold text-[#E6C57B] mb-1">
              Objective
            </h3>
            <p>
              Avoid taking penalty points. When any player reaches the target score
              (50 or 100 points), the player with the <strong className="text-white">lowest</strong> total wins.
            </p>
          </section>

          <section className="pt-4 border-t border-[#1E4030]">
            <h3 className="text-sm font-semibold text-[#E6C57B] mb-2">
              Penalty Cards
            </h3>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-white">
                  <SuitIcon suit="hearts" className="w-4 h-4 text-[#E04352]" />
                  Each Heart
                </span>
                <span className="font-mono-num text-[#E6C57B]">1 pt</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-white">
                  <SuitIcon suit="spades" className="w-4 h-4 text-[#F5F1E8]" />
                  Queen of Spades
                </span>
                <span className="font-mono-num text-[#E6C57B]">13 pts</span>
              </div>
            </div>
          </section>

          <section className="pt-4 border-t border-[#1E4030]">
            <h3 className="text-sm font-semibold text-[#E6C57B] mb-1">
              Passing Cycle
            </h3>
            <p>
              Before each hand, pass 3 cards: Left on Hand 1, Right on Hand 2,
              Across on Hand 3, and Hold (no pass) on Hand 4 — then repeat.
            </p>
          </section>

          <section className="pt-4 border-t border-[#1E4030]">
            <h3 className="text-sm font-semibold text-[#E6C57B] mb-1">
              Playing Tricks
            </h3>
            <ul className="space-y-1.5 list-disc pl-5">
              <li>The holder of the <strong className="text-white">2♣</strong> leads Trick 1.</li>
              <li>Follow the led suit if you can. Highest card of the led suit wins the trick.</li>
              <li>No Hearts or Queen of Spades may be played on Trick 1 (unless you hold nothing else).</li>
              <li>You cannot lead a Heart until Hearts have been broken by discarding a Heart on an earlier trick.</li>
            </ul>
          </section>

          <section className="pt-4 border-t border-[#1E4030]">
            <h3 className="text-sm font-semibold text-[#E6C57B] mb-1">
              Shooting the Moon
            </h3>
            <p>
              If you capture all 13 Hearts <strong className="text-white">and</strong> the Queen of Spades
              (all 26 points in one hand), you score <span className="font-mono-num text-white">0</span> and
              every opponent takes <span className="font-mono-num text-[#E6C57B]">+26</span> points.
            </p>
          </section>
        </div>

        <div className="px-5 py-4 border-t border-[#1E4030] pb-safe">
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[48px] rounded-xl bg-[#D4A24C] text-[#111C15] font-semibold text-sm hover:bg-[#E0B362] active:scale-[0.98] transition-all"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
}
