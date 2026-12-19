/**
 * <Board /> — a dependency-free, fully controlled chessboard.
 *
 * Rendering layers (bottom to top): squares (highlights, coordinates, move hints) →
 * pieces → arrows → dragged piece → promotion picker. Only the squares layer receives
 * pointer events; everything above it is pointer-transparent.
 *
 * Interaction: drag-and-drop (pointer events, mouse + touch), click-click, and keyboard
 * (roving tabindex; arrows move focus, Enter/Space select or move, Escape clears).
 * Pointer motion during a drag is applied straight to the DOM via refs, so dragging
 * never re-renders React.
 */
import {
  memo,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { Chess } from "chess.js";
import type { BoardMove, BoardProps, Color, HighlightKind, Square } from "./types";
import {
  FILES,
  fenTurn,
  isLightSquare,
  isSquare,
  parseFenPieces,
  pieceLabel,
  squareToXY,
  squaresInDisplayOrder,
  trackPieces,
  xyToSquare,
  type BoardPiece,
  type PieceMap,
  type TrackedPiece,
} from "./geometry";
import { Piece } from "./pieces";
import { Arrows } from "./Arrows";
import { PromotionPicker } from "./PromotionPicker";
import "./board.css";

/** Pixels the pointer must travel before a press becomes a drag. */
const DRAG_THRESHOLD = 4;

type Promo = NonNullable<BoardMove["promotion"]>;

interface TargetInfo {
  capture: boolean;
  promotion: boolean;
}

interface Position {
  turn: Color;
  /** from-square → to-square → move info. */
  legal: Map<Square, Map<Square, TargetInfo>>;
  inCheck: boolean;
}

/** Load a FEN leniently: strict first, then unvalidated (for composed/puzzle positions). */
function load(fen: string): Chess | null {
  try {
    return new Chess(fen);
  } catch {
    try {
      return new Chess(fen, { skipValidation: true });
    } catch {
      return null;
    }
  }
}

/** Compute legal moves for a FEN with chess.js; never throws. */
function analyse(fen: string): Position {
  const legal: Position["legal"] = new Map();
  const chess = load(fen);
  if (!chess) return { turn: fenTurn(fen), legal, inCheck: false };
  try {
    for (const m of chess.moves({ verbose: true })) {
      let byTo = legal.get(m.from);
      if (!byTo) legal.set(m.from, (byTo = new Map()));
      byTo.set(m.to, { capture: Boolean(m.captured), promotion: Boolean(m.promotion) });
    }
    return { turn: chess.turn(), legal, inCheck: chess.inCheck() };
  } catch {
    // chess.js can throw on structurally broken positions (e.g. missing kings).
    return { turn: fenTurn(fen), legal: new Map(), inCheck: false };
  }
}

interface Tracked {
  fen: string;
  pieces: TrackedPiece[];
  /** Ids that should jump (not slide) to their new square, e.g. a piece just dropped. */
  instant: ReadonlySet<number>;
}

function track(prev: Tracked | null, fen: string, drop: BoardMove | null): Tracked {
  let maxId = 0;
  for (const p of prev?.pieces ?? []) maxId = Math.max(maxId, p.id);
  const prevById = new Map((prev?.pieces ?? []).map((p) => [p.id, p.square]));
  const pieces = trackPieces(prev?.pieces ?? [], parseFenPieces(fen), () => ++maxId).sort(
    (a, b) => a.id - b.id,
  );
  const instant = new Set<number>();
  if (drop) {
    for (const p of pieces) {
      if (p.square === drop.to && prevById.get(p.id) === drop.from) instant.add(p.id);
    }
  }
  return { fen, pieces, instant };
}

interface PendingPress {
  from: Square;
  piece: BoardPiece;
  pointerId: number;
  startX: number;
  startY: number;
  wasSelected: boolean;
  active: boolean;
}

/* ------------------------------------------------------------------------------------ */

interface PiecesLayerProps {
  pieces: readonly TrackedPiece[];
  orientation: Color;
  animate: boolean;
  instant: ReadonlySet<number>;
  /** Square whose piece is being dragged (rendered as a faint ghost). */
  ghost: Square | null;
}

const PiecesLayer = memo(function PiecesLayer({
  pieces,
  orientation,
  animate,
  instant,
  ghost,
}: PiecesLayerProps) {
  return (
    <div className="cw-board__pieces" aria-hidden="true">
      {pieces.map((p) => {
        const { x, y } = squareToXY(p.square, orientation);
        let cls = "cw-board__piece";
        if (animate && !instant.has(p.id)) cls += " is-animated";
        if (ghost === p.square) cls += " is-ghost";
        return (
          <div
            key={p.id}
            className={cls}
            data-square={p.square}
            style={{ transform: `translate(${x * 100}%, ${y * 100}%)` }}
          >
            <Piece color={p.color} type={p.type} />
          </div>
        );
      })}
    </div>
  );
});

/* ------------------------------------------------------------------------------------ */

function BoardImpl({
  fen,
  orientation = "w",
  movable = "both",
  onMove,
  lastMove = null,
  arrows,
  highlights,
  showCoordinates = true,
  animate = true,
  className,
  ariaLabel = "Chess board",
}: BoardProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const floatRef = useRef<HTMLDivElement>(null);
  const cellRefs = useRef<Partial<Record<Square, HTMLDivElement | null>>>({});
  const pendingRef = useRef<PendingPress | null>(null);
  const pointerRef = useRef({ x: 0, y: 0 });
  const hoverRef = useRef<Square | null>(null);

  const [lastDrop, setLastDrop] = useState<BoardMove | null>(null);
  const [tracked, setTracked] = useState<Tracked>(() => track(null, fen, null));
  const [selection, setSelection] = useState<{ fen: string; square: Square } | null>(null);
  const [dragging, setDragging] = useState<{ from: Square; piece: BoardPiece } | null>(null);
  const [promo, setPromo] = useState<{ fen: string; from: Square; to: Square; color: Color } | null>(
    null,
  );
  const [focusSq, setFocusSq] = useState<Square>(orientation === "w" ? "e2" : "e7");

  // Derive piece identities for the new fen (React's "adjust state while rendering" pattern).
  let view = tracked;
  if (tracked.fen !== fen) {
    view = track(tracked, fen, lastDrop);
    setTracked(view);
  }

  const pieceMap: PieceMap = useMemo(() => parseFenPieces(fen), [fen]);
  const position = useMemo(() => analyse(fen), [fen]);
  const { turn, legal } = position;

  const canMoveColor = useCallback(
    (c: Color) => movable !== "none" && (movable === "both" || movable === c) && c === turn,
    [movable, turn],
  );

  const selectedPiece = selection?.fen === fen ? pieceMap.get(selection.square) : undefined;
  const selected =
    selection && selectedPiece && canMoveColor(selectedPiece.color) ? selection.square : null;
  const activePromo = promo?.fen === fen ? promo : null;
  const targets = selected ? legal.get(selected) : undefined;

  /** All square highlight kinds, merged from props and internal state. */
  const marks = useMemo(() => {
    const m = new Map<Square, HighlightKind[]>();
    const add = (sq: Square | undefined | null, kind: HighlightKind) => {
      if (!sq || !isSquare(sq)) return;
      const list = m.get(sq);
      if (list) {
        if (!list.includes(kind)) list.push(kind);
      } else m.set(sq, [kind]);
    };
    if (lastMove) {
      add(lastMove.from, "lastMove");
      add(lastMove.to, "lastMove");
    }
    for (const h of highlights ?? []) add(h.square, h.kind);
    if (selected) add(selected, "select");
    if (position.inCheck) {
      for (const [sq, p] of pieceMap) if (p.type === "k" && p.color === turn) add(sq, "check");
    }
    return m;
  }, [lastMove, highlights, selected, position.inCheck, pieceMap, turn]);

  const displaySquares = useMemo(() => squaresInDisplayOrder(orientation), [orientation]);

  /* ---------------------------------- move logic ---------------------------------- */

  const commit = (move: BoardMove, viaDrag: boolean) => {
    setSelection(null);
    setPromo(null);
    const accepted = onMove?.(move) !== false;
    // A dropped piece is already under the pointer; it should land, not slide.
    setLastDrop(viaDrag && accepted ? { from: move.from, to: move.to } : null);
  };

  /** Try to play from→to. Returns true if the move was legal (even if a picker opened). */
  const attemptMove = (from: Square, to: Square, viaDrag: boolean): boolean => {
    const info = legal.get(from)?.get(to);
    const piece = pieceMap.get(from);
    if (!info || !piece || !canMoveColor(piece.color)) return false;
    if (info.promotion) {
      setSelection(null);
      setPromo({ fen, from, to, color: piece.color });
      return true;
    }
    commit({ from, to }, viaDrag);
    return true;
  };

  /** Shared click / Enter behaviour for a square. */
  const activateSquare = (sq: Square) => {
    if (selected && selected !== sq && targets?.has(sq)) {
      attemptMove(selected, sq, false);
      return;
    }
    const piece = pieceMap.get(sq);
    if (piece && canMoveColor(piece.color)) {
      setSelection(selected === sq ? null : { fen, square: sq });
    } else {
      setSelection(null);
    }
  };

  const onPick = (p: Promo) => {
    if (!activePromo) return;
    commit({ from: activePromo.from, to: activePromo.to, promotion: p }, false);
    cellRefs.current[activePromo.to]?.focus({ preventScroll: true });
  };
  const onCancelPromo = () => {
    const from = activePromo?.from;
    setPromo(null);
    if (from) cellRefs.current[from]?.focus({ preventScroll: true });
  };

  /* ---------------------------------- pointer --------------------------------------- */

  const squareAtPoint = (clientX: number, clientY: number): Square | null => {
    const rect = rootRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return null;
    const x = Math.floor(((clientX - rect.left) / rect.width) * 8);
    const y = Math.floor(((clientY - rect.top) / rect.height) * 8);
    return xyToSquare(x, y, orientation);
  };

  const squareFromEvent = (e: ReactPointerEvent): Square | null => {
    const el = (e.target as Element | null)?.closest?.("[data-square]");
    const sq = el?.getAttribute("data-square");
    return isSquare(sq) ? sq : squareAtPoint(e.clientX, e.clientY);
  };

  const positionFloat = () => {
    const el = floatRef.current;
    const rect = rootRef.current?.getBoundingClientRect();
    if (!el || !rect) return;
    const size = rect.width / 8;
    const { x, y } = pointerRef.current;
    el.style.transform = `translate(${x - rect.left - size / 2}px, ${y - rect.top - size / 2}px)`;
  };

  const setHover = (sq: Square | null) => {
    if (hoverRef.current === sq) return;
    if (hoverRef.current) cellRefs.current[hoverRef.current]?.removeAttribute("data-drag-over");
    hoverRef.current = sq;
    if (sq) cellRefs.current[sq]?.setAttribute("data-drag-over", "");
  };

  const endPress = () => {
    const p = pendingRef.current;
    pendingRef.current = null;
    setHover(null);
    if (p?.active) setDragging(null);
    if (p) {
      try {
        rootRef.current?.releasePointerCapture?.(p.pointerId);
      } catch {
        /* pointer already released */
      }
    }
    return p;
  };

  // Place the floating piece under the pointer as soon as it mounts.
  useLayoutEffect(() => {
    if (dragging) positionFloat();
  });

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (activePromo) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const sq = squareFromEvent(e);
    if (!sq) return;
    if (pendingRef.current) endPress();
    setFocusSq(sq);
    cellRefs.current[sq]?.focus({ preventScroll: true });

    if (selected && selected !== sq && targets?.has(sq)) {
      e.preventDefault();
      attemptMove(selected, sq, false);
      return;
    }
    const piece = pieceMap.get(sq);
    if (!piece || !canMoveColor(piece.color)) {
      setSelection(null);
      return;
    }
    e.preventDefault();
    pendingRef.current = {
      from: sq,
      piece,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      wasSelected: selected === sq,
      active: false,
    };
    pointerRef.current = { x: e.clientX, y: e.clientY };
    if (selected !== sq) setSelection({ fen, square: sq });
    try {
      rootRef.current?.setPointerCapture?.(e.pointerId);
    } catch {
      /* capture unsupported (e.g. test DOM) */
    }
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const p = pendingRef.current;
    if (!p || p.pointerId !== e.pointerId) return;
    pointerRef.current = { x: e.clientX, y: e.clientY };
    if (!p.active) {
      if (Math.hypot(e.clientX - p.startX, e.clientY - p.startY) < DRAG_THRESHOLD) return;
      p.active = true;
      setDragging({ from: p.from, piece: p.piece });
      return; // the layout effect positions the float once it mounts
    }
    positionFloat();
    setHover(squareAtPoint(e.clientX, e.clientY));
  };

  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const p = pendingRef.current;
    if (!p || p.pointerId !== e.pointerId) return;
    endPress();
    if (p.active) {
      const to = squareAtPoint(e.clientX, e.clientY);
      if (to && to !== p.from) attemptMove(p.from, to, true);
    } else if (p.wasSelected) {
      setSelection(null);
    }
  };

  const onPointerCancel = () => {
    if (pendingRef.current) endPress();
  };

  const onContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    endPress();
    setSelection(null);
  };

  /* ---------------------------------- keyboard -------------------------------------- */

  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (activePromo) return;
    const { x, y } = squareToXY(focusSq, orientation);
    let nx = x;
    let ny = y;
    switch (e.key) {
      case "ArrowLeft":
        nx = Math.max(0, x - 1);
        break;
      case "ArrowRight":
        nx = Math.min(7, x + 1);
        break;
      case "ArrowUp":
        ny = Math.max(0, y - 1);
        break;
      case "ArrowDown":
        ny = Math.min(7, y + 1);
        break;
      case "Home":
        nx = 0;
        break;
      case "End":
        nx = 7;
        break;
      case "Enter":
      case " ":
        e.preventDefault();
        activateSquare(focusSq);
        return;
      case "Escape":
        if (selected) {
          e.preventDefault();
          setSelection(null);
        }
        return;
      default:
        return;
    }
    e.preventDefault();
    const next = xyToSquare(nx, ny, orientation);
    if (next && next !== focusSq) {
      setFocusSq(next);
      cellRefs.current[next]?.focus();
    }
  };

  /* ---------------------------------- render ---------------------------------------- */

  const describe = (sq: Square): string => {
    const piece = pieceMap.get(sq);
    let label = `${sq}, ${piece ? pieceLabel(piece.color, piece.type) : "empty"}`;
    if (selected === sq) label += ", selected";
    const t = targets?.get(sq);
    if (t) label += t.capture ? ", capture available" : ", legal move";
    if (marks.get(sq)?.includes("check")) label += ", in check";
    return label;
  };

  const rows: Square[][] = [];
  for (let i = 0; i < 8; i++) rows.push(displaySquares.slice(i * 8, i * 8 + 8));

  const interactive = movable !== "none";
  const rootClass = [
    "cw-board",
    interactive && "is-interactive",
    dragging && "is-dragging",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      ref={rootRef}
      className={rootClass}
      data-orientation={orientation}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onLostPointerCapture={onPointerCancel}
      onContextMenu={onContextMenu}
    >
      <div className="cw-board__squares" role="grid" aria-label={ariaLabel} onKeyDown={onKeyDown}>
        {rows.map((row, y) => (
          <div role="row" className="cw-board__row" key={y}>
            {row.map((sq, x) => {
              const kinds = marks.get(sq);
              const t = targets?.get(sq);
              const light = isLightSquare(sq);
              const own = pieceMap.get(sq);
              return (
                <div
                  key={sq}
                  ref={(el) => {
                    cellRefs.current[sq] = el;
                  }}
                  role="gridcell"
                  tabIndex={sq === focusSq ? 0 : -1}
                  aria-label={describe(sq)}
                  aria-selected={selected === sq}
                  data-square={sq}
                  data-movable={own && canMoveColor(own.color) ? "" : undefined}
                  className={`cw-sq ${light ? "cw-sq--light" : "cw-sq--dark"}`}
                  onFocus={() => {
                    if (sq !== focusSq) setFocusSq(sq);
                  }}
                >
                  {kinds?.map((k) => (
                    <span key={k} className={`cw-sq__hl cw-sq__hl--${k}`} data-highlight={k} />
                  ))}
                  {showCoordinates && x === 0 && (
                    <span className="cw-sq__coord cw-sq__coord--rank" aria-hidden="true">
                      {sq[1]}
                    </span>
                  )}
                  {showCoordinates && y === 7 && (
                    <span className="cw-sq__coord cw-sq__coord--file" aria-hidden="true">
                      {FILES[sq.charCodeAt(0) - 97]}
                    </span>
                  )}
                  {t && (
                    <span
                      className={t.capture ? "cw-sq__target cw-sq__target--capture" : "cw-sq__target"}
                      data-target={t.capture ? "capture" : "move"}
                    />
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>

      <PiecesLayer
        pieces={view.pieces}
        orientation={orientation}
        animate={animate}
        instant={view.instant}
        ghost={dragging?.from ?? null}
      />

      {arrows && arrows.length > 0 && <Arrows arrows={arrows} orientation={orientation} />}

      {dragging && (
        <div ref={floatRef} className="cw-board__drag" aria-hidden="true">
          <Piece color={dragging.piece.color} type={dragging.piece.type} />
        </div>
      )}

      {activePromo && (
        <PromotionPicker
          square={activePromo.to}
          color={activePromo.color}
          orientation={orientation}
          onPick={onPick}
          onCancel={onCancelPromo}
        />
      )}
    </div>
  );
}

/** Controlled chessboard. See {@link BoardProps} for the full contract. */
export const Board = memo(BoardImpl);
