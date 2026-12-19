import type { PieceSymbol } from "@/components/board/types";
import { formatClock } from "../game/format";

const GLYPH: Record<PieceSymbol, string> = { k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟" };
const NAME: Record<PieceSymbol, string> = { k: "king", q: "queen", r: "rook", b: "bishop", n: "knight", p: "pawn" };

export function PlayerStrip({
  name,
  subtitle,
  avatar,
  isBot,
  captured,
  capturedColor,
  advantage,
  clockMs,
  clockRunning,
  toMove,
  status,
}: {
  name: string;
  subtitle?: string;
  avatar: string;
  isBot?: boolean;
  /** Opponent pieces this player has captured. */
  captured: PieceSymbol[];
  /** Colour of the captured pieces (i.e. the opponent's colour). */
  capturedColor: "w" | "b";
  /** Material lead in pawns, shown only if > 0. */
  advantage: number;
  clockMs: number | null;
  clockRunning: boolean;
  toMove: boolean;
  status?: string;
}) {
  const low = clockMs !== null && clockMs < 20_000;
  return (
    <div className="play-strip" data-to-move={toMove || undefined}>
      <span className="play-strip__avatar" data-bot={isBot || undefined} aria-hidden="true">
        {avatar}
      </span>
      <div className="play-strip__info">
        <div className="play-strip__name">
          {name}
          {subtitle && <span className="play-strip__sub">{subtitle}</span>}
          {status && (
            <span className="play-strip__status" role="status">
              <span className="play-dots" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              {status}
            </span>
          )}
        </div>
        <div
          className="play-captured"
          data-color={capturedColor}
          aria-label={
            captured.length
              ? `Captured: ${captured.map((p) => NAME[p]).join(", ")}${advantage > 0 ? `, up ${advantage}` : ""}`
              : "No captures yet"
          }
        >
          {captured.map((p, i) => (
            <span key={i} className="play-captured__piece" data-piece={p} aria-hidden="true">
              {GLYPH[p]}
            </span>
          ))}
          {advantage > 0 && (
            <span className="play-captured__adv" aria-hidden="true">
              +{advantage}
            </span>
          )}
        </div>
      </div>
      {clockMs !== null && (
        <div
          className="play-clock"
          data-running={clockRunning || undefined}
          data-low={low || undefined}
          role="timer"
          aria-label={`${name} clock ${formatClock(clockMs)}`}
        >
          {formatClock(clockMs)}
        </div>
      )}
    </div>
  );
}
