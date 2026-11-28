import { useState } from 'react';
import {
  type Card,
  type Suit,
  formatRank,
  isQueenOfSpades,
} from '../shared/hearts';

export const CARD_BACK_URL =
  '/src/assets/images/card_back_pattern_1795826436320.jpg';

export function SuitIcon({
  suit,
  className = 'w-4 h-4',
}: {
  suit: Suit;
  className?: string;
}) {
  switch (suit) {
    case 'hearts':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
        </svg>
      );
    case 'diamonds':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M12 2L4.5 12 12 22l7.5-10L12 2z" />
        </svg>
      );
    case 'spades':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M12 2C9 6.5 3.5 9.8 3.5 14c0 2.7 2.1 4.6 4.6 4.6 1.4 0 2.5-.6 3.1-1.5-.1 1.6-.6 3.2-1.7 4.4h5c-1.1-1.2-1.6-2.8-1.7-4.4.6.9 1.7 1.5 3.1 1.5 2.5 0 4.6-1.9 4.6-4.6C20.5 9.8 15 6.5 12 2z" />
        </svg>
      );
    case 'clubs':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M12 2.5a4.1 4.1 0 0 0-3.6 6.1 4.2 4.2 0 1 0-1.4 8.1c1.3 0 2.5-.5 3.3-1.4-.1 1.7-.6 3.4-1.8 4.7h7c-1.2-1.3-1.7-3-1.8-4.7.8.9 2 1.4 3.3 1.4a4.2 4.2 0 1 0-1.4-8.1A4.1 4.1 0 0 0 12 2.5z" />
        </svg>
      );
  }
}

interface PlayingCardProps {
  card: Card;
  size?: 'sm' | 'md' | 'lg';
  selected?: boolean;
  received?: boolean;
  disabled?: boolean;
  interactive?: boolean;
  highlightWinner?: boolean;
  onClick?: () => void;
  className?: string;
}

export function PlayingCard({
  card,
  size = 'md',
  selected = false,
  received = false,
  disabled = false,
  interactive = false,
  highlightWinner = false,
  onClick,
  className = '',
}: PlayingCardProps) {
  const isRed = card.suit === 'hearts' || card.suit === 'diamonds';
  const isQS = isQueenOfSpades(card);
  const rankStr = formatRank(card.rank);
  const isCourt = card.rank >= 11;

  const sizeClasses =
    size === 'sm'
      ? 'w-[54px] h-[78px] rounded-[9px]'
      : size === 'lg'
        ? 'w-[74px] h-[108px] sm:w-[82px] sm:h-[118px] rounded-[11px]'
        : 'w-[66px] h-[96px] sm:w-[74px] sm:h-[108px] rounded-[10px]';

  const colorClass = isRed ? 'text-[#C81E32]' : 'text-[#14181F]';

  const cardSurface = isQS
    ? 'bg-gradient-to-b from-[#FFFDF9] via-[#FFF9EE] to-[#F7EEDB] border-[#C9A24D]'
    : 'bg-[#FFFDF9] border-[#E5DEC9]';

  const Tag = interactive ? 'button' : 'div';

  return (
    <Tag
      type={interactive ? 'button' : undefined}
      onClick={interactive && !disabled ? onClick : undefined}
      disabled={interactive ? disabled : undefined}
      aria-label={`${rankStr} of ${card.suit}${selected ? ', selected' : ''}`}
      aria-pressed={interactive ? selected : undefined}
      className={[
        'relative select-none border text-left transition-transform duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A24C]',
        sizeClasses,
        cardSurface,
        selected ? 'card-elevation-selected -translate-y-4 sm:-translate-y-5 z-20' : 'card-elevation',
        highlightWinner ? 'ring-2 ring-[#D4A24C] ring-offset-2 ring-offset-[#0D3E27]' : '',
        received && !selected ? 'ring-1 ring-[#D4A24C]/80' : '',
        interactive && !disabled && !selected ? 'cursor-pointer hover:-translate-y-2 active:scale-[0.98]' : '',
        disabled ? 'opacity-50 saturate-75 cursor-not-allowed' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {/* Top-Left Index (optimized for fanned hand readability on mobile) */}
      <div
        className={`absolute top-1 left-1.5 flex flex-col items-center leading-none ${colorClass}`}
      >
        <span
          className={`font-bold tracking-tight ${
            size === 'sm' ? 'text-[12px]' : size === 'lg' ? 'text-[16px] sm:text-[17px]' : 'text-[14px] sm:text-[15px]'
          }`}
        >
          {rankStr}
        </span>
        <SuitIcon
          suit={card.suit}
          className={size === 'sm' ? 'w-2.5 h-2.5 mt-0.5' : 'w-3 h-3 sm:w-3.5 sm:h-3.5 mt-0.5'}
        />
      </div>

      {/* Center Emblem */}
      <div
        className={`absolute inset-0 flex items-center justify-center pointer-events-none ${colorClass}`}
      >
        {isQS ? (
          <div className="flex flex-col items-center justify-center">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-[#C9A24D]/70 bg-[#14181F]/[0.04] flex items-center justify-center">
              <SuitIcon suit="spades" className="w-5 h-5 sm:w-6 sm:h-6 text-[#14181F]" />
            </div>
          </div>
        ) : isCourt ? (
          <div className="flex flex-col items-center justify-center opacity-90">
            <span
              className={`font-display font-bold leading-none ${
                size === 'sm' ? 'text-base' : 'text-xl sm:text-2xl'
              }`}
            >
              {rankStr}
            </span>
            <SuitIcon
              suit={card.suit}
              className={size === 'sm' ? 'w-3.5 h-3.5 mt-0.5' : 'w-4 h-4 sm:w-5 sm:h-5 mt-0.5'}
            />
          </div>
        ) : (
          <SuitIcon
            suit={card.suit}
            className={
              size === 'sm'
                ? 'w-5 h-5 opacity-85'
                : size === 'lg'
                  ? 'w-7 h-7 sm:w-8 sm:h-8 opacity-90'
                  : 'w-6 h-6 sm:w-7 sm:h-7 opacity-90'
            }
          />
        )}
      </div>

      {/* Bottom-Right Index */}
      <div
        className={`absolute bottom-1 right-1.5 flex flex-col items-center leading-none rotate-180 ${colorClass}`}
      >
        <span
          className={`font-bold tracking-tight ${
            size === 'sm' ? 'text-[11px]' : 'text-[13px] sm:text-[14px]'
          }`}
        >
          {rankStr}
        </span>
        <SuitIcon
          suit={card.suit}
          className={size === 'sm' ? 'w-2.5 h-2.5 mt-0.5' : 'w-3 h-3 mt-0.5'}
        />
      </div>

      {/* Subtle gold corner check when selected during pass */}
      {selected && (
        <div
          className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-[#D4A24C] text-[#111C15] flex items-center justify-center text-[11px] font-bold shadow"
          aria-hidden="true"
        >
          ✓
        </div>
      )}
    </Tag>
  );
}

export function CardBack({
  size = 'xs',
  className = '',
}: {
  size?: 'xs' | 'sm' | 'md';
  className?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  const dims =
    size === 'xs'
      ? 'w-[22px] h-[32px] rounded-[4px] p-[2px]'
      : size === 'sm'
        ? 'w-[34px] h-[48px] rounded-[6px] p-[2.5px]'
        : 'w-[54px] h-[78px] rounded-[8px] p-[3px]';

  return (
    <div
      className={`bg-[#F7F1E3] border border-[#D8CBB0] shadow-sm overflow-hidden shrink-0 ${dims} ${className}`}
      aria-hidden="true"
    >
      <div className="relative w-full h-full rounded-[2.5px] overflow-hidden bg-[#5B1420]">
        {!imgFailed ? (
          <img
            src={CARD_BACK_URL}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover scale-[1.22]"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#6B1726] to-[#3B0A14] border border-[#D4A24C]/40" />
        )}
      </div>
    </div>
  );
}
