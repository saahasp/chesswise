import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Chess } from "chess.js";
import { Board, type BoardArrow, type BoardHighlight, type BoardMove, type Color } from "@/components/board";
import { Badge, Button } from "@/components/ui";
import { BOT_LEVELS, createEngine, type MoveQuality } from "@/engine";
import { coach } from "@/features/coach";
import { getProgress, updateProgress, type GameRecord } from "@/lib/progress";
import { usePersistentState } from "@/lib/usePersistentState";
import { createAnalysisQueue } from "./game/analysisQueue";
import { describeResult, toPgn } from "./game/gameReducer";
import { materialFromFen } from "./game/material";
import { TIME_CONTROLS, type GameSetup, type PlayedMove } from "./game/types";
import { useChessGame } from "./game/useChessGame";
import { useBotOpponent } from "./hooks/useBotOpponent";
import { useClockTicker } from "./hooks/useClockTicker";
import { accuracyFrom, moveKey, useHints, useMoveFeedback, useQueuedAnalysis } from "./hooks/useCoachSession";
import { CoachPanel } from "./components/CoachPanel";
import { EvalBar } from "./components/EvalBar";
import { MoveList } from "./components/MoveList";
import { PlayerStrip } from "./components/PlayerStrip";
import { ResultModal } from "./components/ResultModal";
import { SetupPanel } from "./components/SetupPanel";
import "./play.css";

const ANALYSIS_DEPTH = 12;

function isTypingTarget(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null;
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    let ok: boolean;
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    ta.remove();
    return ok;
  }
}

export default function PlayPage() {
  const navigate = useNavigate();
  const game = useChessGame();
  const { state, dispatch } = game;

  const [setupOpen, setSetupOpen] = useState(false);
  const showSetup = !state || setupOpen;

  // Dedicated analysis engine (coach + eval bar) so analysis never blocks the bot.
  const [queue] = useState(() => createAnalysisQueue(createEngine, { depth: ANALYSIS_DEPTH }));
  useEffect(() => () => queue.dispose(), [queue]);

  const [showEval, setShowEval] = usePersistentState("play:showEval", false);
  const [flipState, setFlipState] = useState<{ id: string | null; flipped: boolean }>({ id: null, flipped: false });
  const flipped = flipState.id === (state?.id ?? null) && flipState.flipped;
  const [dismissedResult, setDismissedResult] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [resignArmed, setResignArmed] = useState(false);
  const toastTimer = useRef<number | undefined>(undefined);
  const resignTimer = useRef<number | undefined>(undefined);
  useEffect(
    () => () => {
      window.clearTimeout(toastTimer.current);
      window.clearTimeout(resignTimer.current);
    },
    [],
  );

  useEffect(() => {
    document.title = "Play vs Coach-bot · ChessWise";
  }, []);

  const flash = useCallback((msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2200);
  }, []);

  const config = state?.config;
  const playerColor: Color = config?.playerColor ?? "w";
  const botColor: Color = playerColor === "w" ? "b" : "w";
  const level = BOT_LEVELS.find((l) => l.id === config?.botLevel);
  const botName = level?.name ?? "Coach-bot";
  const coachOn = !!config?.coachMode;
  const orientation: Color = flipped ? botColor : playerColor;
  const moves: readonly PlayedMove[] = useMemo(() => state?.moves ?? [], [state?.moves]);
  const active = !!state && !showSetup;

  /* ---------------------------------------------------------------- bot ---- */
  const playUci = useCallback(
    (uci: string) => {
      try {
        new Chess(game.fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] ?? "q" });
      } catch {
        return false;
      }
      dispatch({ type: "move", move: uci });
      return true;
    },
    [dispatch, game.fen],
  );

  const bot = useBotOpponent({
    fen: game.fen,
    active: active && game.isBotTurn,
    level,
    lowTime: !!state?.clocks && state.clocks[botColor] < 15_000,
    onMove: playUci,
  });

  /* -------------------------------------------------------------- clock ---- */
  const onTick = useCallback((elapsedMs: number) => dispatch({ type: "tick", elapsedMs }), [dispatch]);
  useClockTicker(active && !!state?.clocks && !state.result && moves.length > 0, onTick);

  /* -------------------------------------------------------------- coach ---- */
  const liveAnalysis = useQueuedAnalysis(queue, game.fen, active && coachOn && game.isPlayerTurn);
  const evalAnalysis = useQueuedAnalysis(queue, game.viewFen, active && showEval, game.isLive ? 0 : 250);
  const hints = useHints(liveAnalysis, game.fen);
  const feedback = useMoveFeedback({
    queue,
    moves,
    playerColor,
    enabled: active && coachOn,
    gameId: state?.id ?? null,
  });

  const lastPlayerMove = useMemo(() => [...moves].reverse().find((m) => m.color === playerColor), [moves, playerColor]);
  const latestFeedback = lastPlayerMove ? (feedback[moveKey(lastPlayerMove)] ?? null) : null;
  const qualities = useMemo(() => {
    const out: Record<number, MoveQuality | undefined> = {};
    moves.forEach((m, i) => {
      const f = feedback[moveKey(m)];
      if (f?.status === "ready") out[i] = f.explanation.classification.quality;
    });
    return out;
  }, [moves, feedback]);

  const accuracy = useMemo(
    () => accuracyFrom(moves.filter((m) => m.color === playerColor).map((m) => feedback[moveKey(m)]).filter(Boolean)),
    [moves, playerColor, feedback],
  );

  /* ------------------------------------------------------- record result ---- */
  const accuracyRef = useRef(accuracy);
  useEffect(() => {
    accuracyRef.current = accuracy;
  });
  useEffect(() => {
    if (!state?.result) return;
    if (getProgress().games.some((g) => g.id === state.id)) return;
    const record: GameRecord = {
      id: state.id,
      date: new Date().toISOString(),
      pgn: toPgn(state, { botName, botElo: level?.elo }),
      result: state.result.result,
      playerColor: state.config.playerColor,
      botLevel: state.config.botLevel,
      ...(accuracyRef.current !== undefined ? { accuracy: accuracyRef.current } : {}),
    };
    updateProgress((p) => ({ ...p, games: [record, ...p.games] }));
  }, [state, botName, level?.elo]);

  /* ------------------------------------------------------------ actions ---- */
  const startGame = useCallback(
    (setup: GameSetup) => {
      const color: Color = setup.color === "random" ? (Math.random() < 0.5 ? "w" : "b") : setup.color;
      game.start({ botLevel: setup.botLevel, playerColor: color, coachMode: setup.coachMode, timeControl: setup.timeControl });
      setSetupOpen(false);
      setResignArmed(false);
    },
    [game],
  );

  const pgn = useCallback(() => (state ? toPgn(state, { botName, botElo: level?.elo }) : ""), [state, botName, level?.elo]);

  const onCopyPgn = async () => flash((await copyText(pgn())) ? "PGN copied to clipboard" : "Couldn't copy — your browser blocked it");
  const onReview = () => navigate("/review", { state: { pgn: pgn(), playerColor } });
  const onFlip = useCallback(
    () => setFlipState({ id: state?.id ?? null, flipped: !flipped }),
    [state?.id, flipped],
  );
  const onResign = () => {
    if (!resignArmed) {
      setResignArmed(true);
      window.clearTimeout(resignTimer.current);
      resignTimer.current = window.setTimeout(() => setResignArmed(false), 3500);
      return;
    }
    setResignArmed(false);
    dispatch({ type: "resign" });
  };
  const onRematch = () => {
    if (!config) return;
    game.start(config);
    setResignArmed(false);
  };

  const onBoardMove = (m: BoardMove) => {
    if (!game.isPlayerTurn || !game.isLive) return false;
    const uci = m.from + m.to + (m.promotion ?? "");
    try {
      new Chess(game.fen).move({ from: m.from, to: m.to, promotion: m.promotion ?? "q" });
    } catch {
      return false;
    }
    dispatch({ type: "move", move: uci });
    return true;
  };

  /* ---------------------------------------------------------- keyboard ---- */
  const keyHandler = useRef<(e: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    keyHandler.current = (e: KeyboardEvent) => {
      if (!active || e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target)) return;
      if (document.querySelector(".play-modal")) return;
      switch (e.key) {
        case "ArrowLeft":
          dispatch({ type: "step", delta: -1 });
          break;
        case "ArrowRight":
          dispatch({ type: "step", delta: 1 });
          break;
        case "Home":
          dispatch({ type: "view", ply: 0 });
          break;
        case "End":
          dispatch({ type: "view", ply: null });
          break;
        case "h":
        case "H":
          if (coachOn && game.isPlayerTurn && game.isLive && hints.canReveal) hints.reveal();
          else return;
          break;
        case "f":
        case "F":
          onFlip();
          break;
        default:
          return;
      }
      e.preventDefault();
    };
  });
  useEffect(() => {
    const listener = (e: KeyboardEvent) => keyHandler.current(e);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  /* ------------------------------------------------------------- render ---- */
  if (showSetup) {
    return (
      <div className="play play--setup">
        <SetupPanel
          onStart={startGame}
          hasSavedGame={!!state}
          onResume={state ? () => setSetupOpen(false) : undefined}
        />
      </div>
    );
  }

  const material = materialFromFen(game.viewFen);
  const tc = TIME_CONTROLS[state.config.timeControl];
  const result = state.result;
  const resultText = result ? describeResult(result, playerColor) : null;
  const outcome = result ? (result.winner === null ? "draw" : result.winner === playerColor ? "win" : "loss") : null;

  const hintMarks = coachOn && game.isLive && game.isPlayerTurn ? hints.shown : [];
  const arrows: BoardArrow[] = hintMarks.flatMap((h) => h.arrows ?? []);
  const highlights: BoardHighlight[] = hintMarks.flatMap((h) => h.highlights ?? []);
  const evalScore = evalAnalysis?.lines[0]?.score ?? null;

  const strip = (color: Color) => {
    const isBot = color === botColor;
    const diff = color === "w" ? material.diff : -material.diff;
    return (
      <PlayerStrip
        name={isBot ? botName : "You"}
        subtitle={isBot && level ? `~${level.elo}` : undefined}
        avatar={isBot ? botName.slice(0, 1) : "★"}
        isBot={isBot}
        captured={material.captured[color]}
        capturedColor={color === "w" ? "b" : "w"}
        advantage={diff}
        clockMs={state.clocks ? state.clocks[color] : null}
        clockRunning={!result && moves.length > 0 && game.turn === color}
        toMove={!result && game.turn === color}
        status={isBot && bot.thinking ? "thinking" : undefined}
      />
    );
  };

  let idleText: string;
  if (result && resultText) idleText = `${resultText.title}. Want to look back through it together? Hit “Review this game”.`;
  else if (!game.isPlayerTurn) idleText = `${botName} is thinking. I'll be thinking along with you.`;
  else if (moves.length === 0)
    idleText = "You have White. Grab some space in the centre and get your knights and bishops out.";
  else {
    let described: string;
    try {
      described = coach.describePosition(game.fen, liveAnalysis ?? undefined);
    } catch {
      described = "";
    }
    idleText = described || "Your move. Stuck? Ask me for a hint.";
  }

  const statusLine = result
    ? resultText!.title
    : !game.isLive
      ? `Viewing move ${Math.ceil(game.ply / 2)}${game.ply % 2 === 1 ? "" : "…"}`
      : game.isPlayerTurn
        ? "Your move"
        : `${botName} to move`;

  return (
    <div className="play">
      <div className="play-stage">
        {showEval && <EvalBar score={evalScore} orientation={orientation} />}
        <div className="play-boardcol">
          {strip(orientation === "w" ? "b" : "w")}
          <div className="play-board" data-history={!game.isLive || undefined}>
            <Board
              fen={game.viewFen}
              orientation={orientation}
              movable={game.isLive && game.isPlayerTurn ? playerColor : "none"}
              onMove={onBoardMove}
              lastMove={game.lastMove}
              arrows={arrows}
              highlights={highlights}
              ariaLabel={`Chess board, you play ${playerColor === "w" ? "White" : "Black"}`}
            />
            {!game.isLive && (
              <button type="button" className="play-board__live" onClick={() => dispatch({ type: "view", ply: null })}>
                Viewing history — back to live <kbd>End</kbd>
              </button>
            )}
          </div>
          {strip(orientation)}
        </div>
      </div>

      <aside className="play-panel" aria-label="Game panel">
        <header className="play-panel__head">
          <div>
            <p className="play-eyebrow">vs {botName}</p>
            <h1 className="play-panel__status" aria-live="polite">
              {statusLine}
            </h1>
          </div>
          <div className="play-panel__badges">
            <Badge tone="accent">{tc ? tc.label : "Untimed"}</Badge>
            {coachOn && <Badge tone="success">Coach on</Badge>}
          </div>
        </header>

        {bot.error && (
          <div className="play-alert" role="alert">
            <p>
              {botName} couldn't move: {bot.error}
            </p>
            <Button size="sm" variant="secondary" onClick={bot.retry}>
              Try again
            </Button>
          </div>
        )}
        {!level && !result && (
          <div className="play-alert" role="alert">
            <p>This bot isn't available any more. Start a new game to pick another opponent.</p>
          </div>
        )}

        {coachOn ? (
          <CoachPanel
            feedback={latestFeedback}
            lastSan={lastPlayerMove?.san ?? null}
            hints={game.isLive ? hintMarks : []}
            canReveal={hints.canReveal}
            hintsReady={hints.ready}
            onHint={hints.reveal}
            hintAvailable={!result && game.isPlayerTurn && game.isLive}
            idleText={idleText}
          />
        ) : (
          <p className="play-panel__note">
            Coach is off for this game — just you and {botName}. Turn it on from <em>New game</em> any time.
          </p>
        )}

        <section className="play-movecard" aria-label="Moves">
          <MoveList moves={moves} ply={game.ply} qualities={qualities} onSelect={(ply) => dispatch({ type: "view", ply })} />
          <div className="play-nav" role="group" aria-label="Move navigation">
            <Button size="sm" variant="ghost" aria-label="First position" title="First (Home)" disabled={game.ply === 0} onClick={() => dispatch({ type: "view", ply: 0 })}>
              ⏮
            </Button>
            <Button size="sm" variant="ghost" aria-label="Previous move" title="Previous (←)" disabled={game.ply === 0} onClick={() => dispatch({ type: "step", delta: -1 })}>
              ◀
            </Button>
            <Button size="sm" variant="ghost" aria-label="Next move" title="Next (→)" disabled={game.isLive} onClick={() => dispatch({ type: "step", delta: 1 })}>
              ▶
            </Button>
            <Button size="sm" variant="ghost" aria-label="Latest position" title="Live (End)" disabled={game.isLive} onClick={() => dispatch({ type: "view", ply: null })}>
              ⏭
            </Button>
          </div>
        </section>

        <div className="play-controls" role="toolbar" aria-label="Game controls">
          {!result ? (
            <>
              <Button size="sm" onClick={() => dispatch({ type: "undo" })} disabled={!game.canUndo} title="Take back your last move">
                ↶ Takeback
              </Button>
              <Button size="sm" variant={resignArmed ? "danger" : "secondary"} onClick={onResign} disabled={moves.length === 0}>
                {resignArmed ? "Really resign?" : "⚑ Resign"}
              </Button>
            </>
          ) : (
            <Button size="sm" variant="primary" onClick={onReview}>
              Review this game
            </Button>
          )}
          <Button size="sm" onClick={() => setSetupOpen(true)}>
            ＋ New game
          </Button>
          <Button size="sm" variant="ghost" onClick={onFlip} aria-keyshortcuts="f" title="Flip board (F)">
            ⇅ Flip
          </Button>
          <Button size="sm" variant="ghost" onClick={onCopyPgn} disabled={moves.length === 0}>
            Copy PGN
          </Button>
          <Button
            size="sm"
            variant="ghost"
            role="switch"
            aria-checked={showEval}
            onClick={() => setShowEval((v) => !v)}
            title={showEval ? "Hide the engine evaluation" : "No peeking! Show the engine evaluation"}
          >
            {showEval ? "Hide eval" : "Show eval"}
          </Button>
        </div>

        <p className="play-shortcuts play-muted">
          <kbd>←</kbd>
          <kbd>→</kbd> browse · <kbd>F</kbd> flip{coachOn && <> · <kbd>H</kbd> hint</>}
        </p>
      </aside>

      {result && resultText && outcome && dismissedResult !== state.id && (
        <ResultModal
          title={resultText.title}
          detail={resultText.detail}
          outcome={outcome}
          accuracy={accuracy}
          onClose={() => setDismissedResult(state.id)}
          onReview={onReview}
          onRematch={onRematch}
          onNewGame={() => setSetupOpen(true)}
        />
      )}

      <div className="play-toast" role="status" aria-live="polite" data-visible={toast ? true : undefined}>
        {toast}
      </div>
    </div>
  );
}
