import { useEffect, useMemo, useReducer, useRef, useState, type Dispatch } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { Board, type BoardArrow, type BoardHighlight, type Color } from "@/components/board";
import { Button, Segmented } from "@/components/ui";
import { formatScore } from "@/engine";
import { coach } from "@/features/coach";
import { isBookMove, lookupOpening } from "@/features/openings/book";
import { getProgress, updateProgress } from "@/lib/progress";
import { useBatchAnalysis, useLiveLines } from "./analysis/hooks";
import { AnalysisStatus } from "./components/AnalysisStatus";
import { CoachPanel, type CoachContent } from "./components/CoachPanel";
import { EngineLines } from "./components/EngineLines";
import { EvalBar } from "./components/EvalBar";
import { EvalGraph } from "./components/EvalGraph";
import { ImportView } from "./components/ImportView";
import { KeyMoments } from "./components/KeyMoments";
import { MoveList } from "./components/MoveList";
import { SummaryCard, type PlayerInfo } from "./components/SummaryCard";
import { VariationBar } from "./components/VariationBar";
import { moveCoachText } from "./lib/coachText";
import { loadFromLocation } from "./lib/load";
import { currentFen, currentMove, initialNavState, navReducer, type NavAction, type NavState } from "./lib/navigation";
import { toPgn } from "./lib/pgn";
import { QUALITY_META } from "./lib/quality";
import { completeResult, evaluatePosition, reviewGame, type PositionEval } from "./lib/review";
import { formatLine, moveLabel, START_FEN, terminalState } from "./lib/timeline";
import "./review.css";

function safeOpening(sans: string[]) {
  if (sans.length === 0) return null;
  try {
    return lookupOpening(sans);
  } catch {
    return null;
  }
}

function evalLabel(e: PositionEval | null): string {
  if (!e) return "…";
  if (e.terminal?.kind === "checkmate") return e.terminal.winner === "w" ? "1-0" : "0-1";
  if (e.terminal) return "½-½";
  return formatScore(e.score);
}

function terminalText(fen: string): string | null {
  const t = terminalState(fen);
  if (!t) return null;
  if (t.kind === "checkmate") return `Checkmate — ${t.winner === "w" ? "White" : "Black"} wins.`;
  if (t.kind === "stalemate") return "Stalemate — the game is drawn.";
  return "Draw by insufficient material.";
}

function isTypingTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  // The board has its own arrow-key square navigation.
  return el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName) || !!el.closest(".cw-board");
}

export default function ReviewPage() {
  const location = useLocation();
  const [params] = useSearchParams();
  const [initial] = useState(() => loadFromLocation(location.state, params, getProgress().games));
  const [nav, dispatch] = useReducer(navReducer, initial, (i) =>
    i?.ok ? navReducer(initialNavState, { type: "load", game: i.game }) : initialNavState,
  );

  useEffect(() => {
    document.title = nav.game ? "Game review · ChessWise" : "Review a game · ChessWise";
  }, [nav.game]);

  if (!nav.game) {
    return (
      <ImportView
        initialError={initial && !initial.ok ? initial.error : null}
        onLoad={(game) => {
          dispatch({ type: "load", game });
          window.scrollTo({ top: 0 });
        }}
      />
    );
  }
  return <ReviewWorkspace key={nav.game.id} nav={nav} dispatch={dispatch} />;
}

type Tab = "analysis" | "report";

function ReviewWorkspace({ nav, dispatch }: { nav: NavState; dispatch: Dispatch<NavAction> }) {
  const game = nav.game!;
  const { timeline } = game;
  const variation = nav.variation;
  const plies = timeline.moves.length;

  const batch = useBatchAnalysis(timeline.fens);
  const { lookup } = batch;
  const review = useMemo(() => reviewGame(timeline, lookup, { isBookMove }), [timeline, lookup]);
  const sans = useMemo(() => timeline.moves.map((m) => m.san), [timeline]);
  const isStandard = timeline.startFen === START_FEN;
  const opening = useMemo(() => (isStandard ? safeOpening(sans) : null), [isStandard, sans]);

  const fen = currentFen(nav)!;
  const move = currentMove(nav);
  const live = useLiveLines(fen, true);

  const [orientation, setOrientation] = useState<Color>(game.orientation);
  const [tab, setTab] = useState<Tab>(plies > 0 && game.source !== "board" ? "report" : "analysis");
  const [hover, setHover] = useState<{ fen: string; uci: string } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
  }, []);

  // ── keyboard navigation ────────────────────────────────────────────────────────────
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || isTypingTarget(e.target)) return;
      const action: NavAction | null =
        e.key === "ArrowLeft"
          ? { type: "step", delta: -1 }
          : e.key === "ArrowRight"
            ? { type: "step", delta: 1 }
            : e.key === "Home" || e.key === "ArrowUp"
              ? { type: "first" }
              : e.key === "End" || e.key === "ArrowDown"
                ? { type: "last" }
                : e.key === "Escape"
                  ? { type: "exitVariation" }
                  : null;
      if (action) {
        e.preventDefault();
        dispatch(action);
      } else if (e.key === "f" || e.key === "F") {
        setOrientation((o) => (o === "w" ? "b" : "w"));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dispatch]);

  // ── record accuracy back onto the saved game ───────────────────────────────────────
  useEffect(() => {
    if (batch.status !== "done" || !game.recordId) return;
    const record = getProgress().games.find((g) => g.id === game.recordId);
    if (!record || record.accuracy != null) return;
    const acc = review.sides[record.playerColor].accuracy;
    if (acc == null) return;
    updateProgress((p) => ({
      ...p,
      games: p.games.map((g) => (g.id === record.id ? { ...g, accuracy: Math.round(acc * 10) / 10 } : g)),
    }));
  }, [batch.status, game.recordId, review]);

  // ── what's on the board ────────────────────────────────────────────────────────────
  const mainReview = !variation && nav.ply > 0 ? review.moves[nav.ply - 1] : null;
  const liveEval = useMemo(() => evaluatePosition(fen, live.result ?? undefined), [fen, live.result]);
  const shownEval = (!variation ? review.evals[nav.ply] : null) ?? liveEval;

  const explanation = useMemo(() => {
    if (!mainReview?.classification || mainReview.book) return null;
    const { fenBefore, fenAfter, uci } = mainReview.move;
    const before = completeResult(fenBefore, lookup(fenBefore));
    const after = completeResult(fenAfter, lookup(fenAfter));
    if (!before || !after) return null;
    try {
      return coach.explainMove({ fenBefore, moveUci: uci, before, after });
    } catch {
      return null;
    }
  }, [mainReview, lookup]);

  const positionText = useMemo(() => {
    try {
      return coach.describePosition(fen, live.result ?? undefined);
    } catch {
      return "";
    }
  }, [fen, live.result]);

  const coachContent: CoachContent = useMemo(() => {
    if (variation) {
      const base = review.evals[variation.basePly];
      const first = variation.moves[0];
      const foundBest = base?.bestMoveUci && first.uci === base.bestMoveUci;
      return {
        heading: `Exploring ${formatLine(variation.moves.slice(0, variation.cursor).slice(-3))}`,
        body:
          (foundBest && variation.cursor === 1 ? "That's the engine's top choice here. " : "") +
          (terminalText(fen) ?? (positionText || "Play any move to keep exploring — the engine follows along.")),
        evalBefore: base ? evalLabel(base) : undefined,
        evalAfter: liveEval ? evalLabel(liveEval) : undefined,
        pending: live.searching && !live.result,
      };
    }
    if (!mainReview) {
      return {
        heading: plies ? "Ready when you are" : "Analysis board",
        body: plies
          ? "Step through the game with ← and →, click any move, or tap the graph to jump to a turning point."
          : positionText || "Make moves on the board — the engine and coach follow along.",
      };
    }
    const openingHere = mainReview.book && isStandard ? safeOpening(sans.slice(0, nav.ply))?.name : null;
    const text = moveCoachText(mainReview, explanation, openingHere);
    const before = review.evals[nav.ply - 1];
    const after = review.evals[nav.ply];
    return {
      heading: text.heading,
      quality: mainReview.quality,
      body: text.body,
      better: text.better,
      themes: text.themes,
      evalBefore: before ? evalLabel(before) : undefined,
      evalAfter: after ? evalLabel(after) : undefined,
      pending: !mainReview.quality,
    };
  }, [variation, mainReview, explanation, review, fen, positionText, liveEval, live.searching, live.result, plies, isStandard, sans, nav.ply]);

  const arrows = useMemo(() => {
    const out: BoardArrow[] = [];
    if (mainReview?.classification && mainReview.quality && QUALITY_META[mainReview.quality].isError) {
      const { from, to, uci } = mainReview.move;
      out.push({ from, to, color: mainReview.quality === "inaccuracy" ? "yellow" : "red" });
      const best = mainReview.classification.bestMoveUci;
      if (best && best !== uci) out.push({ from: best.slice(0, 2), to: best.slice(2, 4), color: "green" });
    }
    if (hover && hover.fen === fen) out.push({ from: hover.uci.slice(0, 2), to: hover.uci.slice(2, 4), color: "blue" });
    return out;
  }, [mainReview, hover, fen]);

  const highlights = useMemo(() => {
    const out: BoardHighlight[] = [];
    if (mainReview?.quality) {
      if (QUALITY_META[mainReview.quality].isError) out.push({ square: mainReview.move.to, kind: "bad" });
      else if (mainReview.quality === "brilliant" || mainReview.quality === "best")
        out.push({ square: mainReview.move.to, kind: "good" });
    }
    return out;
  }, [mainReview]);

  const whiteWin = useMemo(() => review.evals.map((e) => e?.whiteWin ?? null), [review]);
  const qualities = useMemo(() => review.moves.map((m) => m.quality), [review]);
  const describePly = (ply: number) => {
    if (ply === 0) return `Start · ${evalLabel(review.evals[0])}`;
    const m = timeline.moves[ply - 1];
    return `${moveLabel(m.moveNumber, m.color)} ${m.san} · ${evalLabel(review.evals[ply])}`;
  };

  const players: Record<Color, PlayerInfo> = {
    w: { name: game.headers.White?.trim() || "White", rating: game.headers.WhiteElo?.replace(/^\?$/, "") || undefined },
    b: { name: game.headers.Black?.trim() || "Black", rating: game.headers.BlackElo?.replace(/^\?$/, "") || undefined },
  };
  const title =
    game.source === "board" && !game.headers.White
      ? "Analysis board"
      : game.source === "fen" && !game.headers.White
        ? "Position analysis"
        : `${players.w.name} vs ${players.b.name}`;
  const subtitle = [game.headers.Event, game.headers.Date?.replace(/\.\?\?/g, "")]
    .filter((s) => s && s !== "?" && s !== "-")
    .join(" · ");

  const flash = (msg: string) => {
    setNotice(msg);
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(null), 2200);
  };
  const copy = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text);
      flash(`${what} copied`);
    } catch {
      flash(`Couldn't copy the ${what} — your browser blocked it`);
    }
  };

  const showBest = () => {
    if (!mainReview) return;
    const before = lookup(mainReview.move.fenBefore);
    const pv = before?.lines[0]?.pv ?? (mainReview.classification?.bestMoveUci ? [mainReview.classification.bestMoveUci] : []);
    if (pv.length === 0) return;
    dispatch({ type: "goto", ply: nav.ply - 1 });
    dispatch({ type: "preview", uci: pv.slice(0, 8), cursor: 1 });
    setTab("analysis");
  };

  const jump = (ply: number) => {
    dispatch({ type: "goto", ply });
    setTab("analysis");
  };

  const coachActions =
    mainReview?.quality && QUALITY_META[mainReview.quality].isError ? (
      <>
        <Button size="sm" variant="primary" onClick={showBest}>
          Show best line
        </Button>
        <Button size="sm" variant="secondary" onClick={() => dispatch({ type: "goto", ply: nav.ply - 1 })}>
          Find a better move
        </Button>
      </>
    ) : null;

  const graphPly = variation ? variation.basePly : nav.ply;
  const atStart = !variation && nav.ply === 0;
  const atEnd = variation ? variation.cursor >= variation.moves.length : nav.ply >= plies;

  return (
    <div className="rv">
      <header className="rv-head">
        <div className="rv-head__text">
          <p className="rv-eyebrow">Game review</p>
          <h1 className="rv-head__title">{title}</h1>
          {(subtitle || opening) && (
            <p className="rv-head__sub">
              {subtitle}
              {subtitle && opening ? " · " : ""}
              {opening && (
                <>
                  <span className="mono">{opening.eco}</span> {opening.name}
                </>
              )}
            </p>
          )}
        </div>
        <div className="rv-head__actions">
          <span className="rv-notice" role="status" aria-live="polite">
            {notice}
          </span>
          {plies > 0 && (
            <Button size="sm" variant="ghost" onClick={() => void copy(toPgn(game), "PGN")}>
              Copy PGN
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={() => void copy(fen, "FEN")}>
            Copy FEN
          </Button>
          <Button size="sm" variant="secondary" onClick={() => dispatch({ type: "close" })}>
            New review
          </Button>
        </div>
      </header>

      <div className="rv-grid">
        <section className="rv-boardcol" aria-label="Board">
          <div className="rv-boardwrap">
            <EvalBar
              whiteWin={shownEval?.whiteWin ?? null}
              label={evalLabel(shownEval)}
              orientation={orientation}
              pending={!shownEval}
            />
            <div className="rv-board">
              <Board
                fen={fen}
                orientation={orientation}
                movable="both"
                onMove={(m) => {
                  dispatch({ type: "play", move: m });
                }}
                lastMove={move ? { from: move.from, to: move.to } : null}
                arrows={arrows}
                highlights={highlights}
                ariaLabel={`Review board${move ? `, after ${move.san}` : ""}`}
              />
            </div>
          </div>

          <div className="rv-controls" role="toolbar" aria-label="Move navigation">
            <Button variant="ghost" onClick={() => dispatch({ type: "first" })} disabled={atStart} aria-label="First move (Home)" title="First move (Home)">
              <span aria-hidden="true">⏮</span>
            </Button>
            <Button variant="ghost" onClick={() => dispatch({ type: "step", delta: -1 })} disabled={atStart} aria-label="Previous move (←)" title="Previous move (←)">
              <span aria-hidden="true">◀</span>
            </Button>
            <Button variant="ghost" onClick={() => dispatch({ type: "step", delta: 1 })} disabled={atEnd} aria-label="Next move (→)" title="Next move (→)">
              <span aria-hidden="true">▶</span>
            </Button>
            <Button variant="ghost" onClick={() => dispatch({ type: "last" })} disabled={!variation && nav.ply >= plies} aria-label="Last move (End)" title="Last move (End)">
              <span aria-hidden="true">⏭</span>
            </Button>
            <span className="rv-controls__sep" aria-hidden="true" />
            <Button variant="ghost" onClick={() => setOrientation((o) => (o === "w" ? "b" : "w"))} aria-label="Flip board (F)" title="Flip board (F)">
              <span aria-hidden="true">⇅</span>
            </Button>
          </div>

          {variation && (
            <VariationBar
              variation={variation}
              onSelect={(cursor) => dispatch({ type: "varGoto", cursor })}
              onExit={() => dispatch({ type: "exitVariation" })}
            />
          )}

          <EvalGraph whiteWin={whiteWin} qualities={qualities} ply={graphPly} onSelect={jump} describe={describePly} />
          <p className="rv-hint">
            <kbd>←</kbd> <kbd>→</kbd> step · <kbd>Home</kbd> <kbd>End</kbd> jump · <kbd>F</kbd> flip · drag pieces to try your own
            ideas
          </p>
        </section>

        <aside className="rv-side">
          <AnalysisStatus snap={batch} onCancel={batch.cancel} onResume={batch.resume} />
          {plies > 0 && (
            <Segmented<Tab>
              ariaLabel="Panel"
              value={tab}
              onChange={setTab}
              options={[
                { value: "report", label: "Report" },
                { value: "analysis", label: "Moves & coach" },
              ]}
            />
          )}

          {tab === "report" && plies > 0 ? (
            <div className="rv-panel">
              <SummaryCard
                players={players}
                result={game.result}
                opening={opening}
                review={review}
                onFilter={(color, quality) => {
                  const m = review.moves.find((x) => x.move.color === color && x.quality === quality);
                  if (m) jump(m.move.index + 1);
                }}
              />
              <KeyMoments moments={review.keyMoments} onSelect={jump} complete={review.complete} />
              <Button variant="primary" onClick={() => jump(nav.ply === 0 ? 1 : nav.ply)}>
                Step through the moves
              </Button>
            </div>
          ) : (
            <div className="rv-panel">
              <CoachPanel content={coachContent} actions={coachActions} />
              <EngineLines
                fen={fen}
                result={live.result}
                searching={live.searching}
                error={live.error}
                terminal={terminalText(fen)}
                onPreview={(uci, cursor) => dispatch({ type: "preview", uci, cursor })}
                onHover={(uci) => setHover(uci ? { fen, uci } : null)}
              />
              <section className="rv-moves" aria-label="Move list">
                <h3 className="rv-panel-title">Moves</h3>
                <MoveList moves={review.moves} ply={nav.ply} dimmed={!!variation} onSelect={(ply) => dispatch({ type: "goto", ply })} />
              </section>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
