import "@/components/ui/ui.css";
import { Link } from "react-router-dom";
import { useProgress } from "@/lib/useProgress";
import { GITHUB_URL } from "@/components/layout/links";
import { HintBoard } from "./landing/HintBoard";
import "./landing/landing.css";

const LADDER = [
  { title: "The idea", body: "A nudge about what kind of move to look for: a fork, a loose piece, a weak king, a lead in development." },
  { title: "The piece", body: "Which of your pieces should move. You still have to find where it goes." },
  { title: "The square", body: "Where the move lands, so you can work out why it works before you play it." },
  { title: "The move", body: "The full move, with an arrow on the board and a sentence explaining what it wins." },
];

const FEATURES = [
  {
    to: "/play",
    glyph: "\u265A",
    title: "Play",
    body: "Play Stockfish at a strength that fits you, from your first game to club level. Ask the coach for a hint whenever you're stuck.",
    cta: "Play a game",
  },
  {
    to: "/puzzles",
    glyph: "\u265E",
    title: "Puzzles",
    body: "Tactics picked for your rating. Your puzzle rating moves with every solve, and the same hint ladder is there when a position won't give.",
    cta: "Solve puzzles",
  },
  {
    to: "/openings",
    glyph: "\u265F",
    title: "Openings",
    body: "Learn the ideas behind popular openings, then drill the moves until you can play them without thinking.",
    cta: "Study openings",
  },
  {
    to: "/review",
    glyph: "\u265D",
    title: "Game review",
    body: "Go back over a game you played here, or paste in a PGN. Every move gets graded, and the coach explains the turning points in plain English.",
    cta: "Review a game",
  },
];

function ProgressStrip() {
  const p = useProgress();
  const games = p.games.length;
  if (p.puzzlesAttempted === 0 && p.puzzlesSolved === 0 && games === 0) return null;
  return (
    <section className="lp-progress" aria-labelledby="lp-progress-title">
      <div className="lp-wrap lp-progress__inner">
        <h2 id="lp-progress-title" className="lp-progress__title">
          Welcome back
        </h2>
        <dl className="lp-progress__stats">
          <div>
            <dt>Puzzle rating</dt>
            <dd>{Math.round(p.puzzleRating)}</dd>
          </div>
          <div>
            <dt>Puzzles solved</dt>
            <dd>{p.puzzlesSolved}</dd>
          </div>
          <div>
            <dt>Games played</dt>
            <dd>{games}</dd>
          </div>
        </dl>
        <Link to={p.puzzlesAttempted > 0 ? "/puzzles" : "/play"} className="lp-progress__link">
          {p.puzzlesAttempted > 0 ? "Keep solving" : "Play another game"}
        </Link>
      </div>
    </section>
  );
}

export default function LandingPage() {
  return (
    <div className="lp">
      <section className="lp-hero" aria-labelledby="lp-title">
        <div className="lp-wrap lp-hero__grid">
          <div className="lp-hero__copy">
            <h1 id="lp-title" className="lp-hero__title">
              A chess coach that gives you hints, not answers.
            </h1>
            <p className="lp-hero__lede">
              Play Stockfish at your level, solve puzzles, drill openings and review your games. When you're stuck, ChessWise
              helps one step at a time, so you learn to find the move yourself.
            </p>
            <div className="lp-hero__ctas">
              <Link to="/play" className="cw-btn cw-btn--primary cw-btn--lg">
                Play the coach
              </Link>
              <Link to="/puzzles" className="cw-btn cw-btn--secondary cw-btn--lg">
                Try a puzzle
              </Link>
            </div>
            <p className="lp-hero__note">Free and open source. No account. Runs entirely in your browser.</p>
          </div>
          <HintBoard />
        </div>
      </section>

      <ProgressStrip />

      <section className="lp-ladder" aria-labelledby="lp-ladder-title">
        <div className="lp-wrap lp-ladder__grid">
          <div className="lp-ladder__intro">
            <h2 id="lp-ladder-title" className="lp-h2">
              Four hints before the answer
            </h2>
            <p>
              Most engines show you the best move and move on. The ChessWise coach climbs a ladder instead. Each rung tells you a
              little more, and you can stop the moment it clicks. That moment is where the learning happens.
            </p>
            <p className="lp-muted">
              The coach reads Stockfish's analysis and turns it into plain-English guidance on your device. There's no chatbot and
              no server behind it.
            </p>
          </div>
          <ol className="lp-ladder__steps">
            {LADDER.map((s, i) => (
              <li key={s.title} className="lp-step" style={{ ["--i" as string]: i }}>
                <span className="lp-step__n" aria-hidden="true">
                  {i + 1}
                </span>
                <div>
                  <h3 className="lp-step__title">{s.title}</h3>
                  <p className="lp-step__body">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="lp-features" aria-labelledby="lp-features-title">
        <div className="lp-wrap">
          <h2 id="lp-features-title" className="lp-h2">
            Everything you need to get better
          </h2>
          <ul className="lp-checker">
            {FEATURES.map((f, i) => (
              <li key={f.to} className={i === 1 || i === 2 ? "lp-tile lp-tile--dark" : "lp-tile"}>
                <span className="lp-tile__glyph" aria-hidden="true">
                  {f.glyph + "\uFE0E"}
                </span>
                <h3 className="lp-tile__title">{f.title}</h3>
                <p className="lp-tile__body">{f.body}</p>
                <Link to={f.to} className="lp-tile__link">
                  {f.cta}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="lp-private" aria-labelledby="lp-private-title">
        <div className="lp-wrap lp-private__grid">
          <div>
            <h2 id="lp-private-title" className="lp-h2">
              Your games stay on your device
            </h2>
            <p>
              The Stockfish engine, the coach, the puzzles and your progress all live in this browser tab. There's nothing to sign
              up for and nothing to sell you.
            </p>
            <p>
              <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer">
                Read the source on GitHub
              </a>
            </p>
          </div>
          <ul className="lp-private__list">
            <li>
              <strong>No account.</strong> Open the page and play. Your rating and history are saved locally.
            </li>
            <li>
              <strong>No ads or tracking.</strong> No analytics, no cookies, no third-party scripts.
            </li>
            <li>
              <strong>Nothing leaves your device.</strong> Analysis runs on your own computer, even for full-game reviews.
            </li>
            <li>
              <strong>Open source.</strong> GPL-3.0, like the Stockfish engine it's built on.
            </li>
          </ul>
        </div>
      </section>

      <section className="lp-closing" aria-label="About ChessWise">
        <div className="lp-wrap">
          <p className="lp-closing__line">
            Built by high school students in Virginia Beach, for anyone who wants to get better at chess.{" "}
            <Link to="/about">Read our story</Link>
          </p>
        </div>
      </section>
    </div>
  );
}
