/**
 * Public contract for the <Board /> component. Feature pages depend ONLY on this file
 * and on `Board` exported from `./Board`. Do not break these types.
 */
export type Color = "w" | "b";
export type Square = string; // "a1".."h8"
export type PieceSymbol = "p" | "n" | "b" | "r" | "q" | "k";

export interface BoardMove {
  from: Square;
  to: Square;
  promotion?: Exclude<PieceSymbol, "p" | "k">;
}

export type ArrowColor = "green" | "blue" | "red" | "yellow";
export interface BoardArrow {
  from: Square;
  to: Square;
  color?: ArrowColor;
}

export type HighlightKind = "lastMove" | "check" | "hint" | "good" | "bad" | "select";
export interface BoardHighlight {
  square: Square;
  kind: HighlightKind;
}

export interface BoardProps {
  /** Position to render, as FEN. The board is fully controlled by this prop. */
  fen: string;
  /** Which side is at the bottom. Default "w". */
  orientation?: Color;
  /**
   * Which color(s) the user may move. "none" disables interaction.
   * Default: "both". The board only offers LEGAL moves (computed from fen via chess.js).
   */
  movable?: Color | "both" | "none";
  /**
   * Called when the user makes a legal move (via drag or click-click).
   * Promotion choice is handled by the board's own picker before calling this.
   * Return false to reject the move visually (piece snaps back); anything else accepts.
   */
  onMove?: (move: BoardMove) => boolean | void;
  /** Last move to highlight. */
  lastMove?: { from: Square; to: Square } | null;
  /** Arrows to draw (engine best move, hints, etc). */
  arrows?: BoardArrow[];
  /** Extra square highlights. The board auto-highlights a king in check. */
  highlights?: BoardHighlight[];
  /** Show coordinates. Default true. */
  showCoordinates?: boolean;
  /** Animate piece movement between fen changes. Default true. */
  animate?: boolean;
  /** Optional class for sizing; the board is square and fills its container width. */
  className?: string;
  /** Accessible label. */
  ariaLabel?: string;
}
