import "@/components/ui/ui.css";
import { useState } from "react";
import { Link } from "react-router-dom";
import { resetProgress } from "@/lib/progress";
import { FEEDBACK_URL, GITHUB_URL } from "@/components/layout/links";
import { KnightMark } from "@/components/layout/Logo";
import "./about/about.css";

const CREDITS = [
  {
    name: "Stockfish",
    href: "https://stockfishchess.org/",
    note: "The open-source engine behind every evaluation, bot move and game review. GPL-3.0.",
  },
  {
    name: "stockfish.js",
    href: "https://github.com/nmrugg/stockfish.js",
    note: "Nathan Rugg's WebAssembly build of Stockfish, which lets the engine run in a browser tab. GPL-3.0.",
  },
  {
    name: "chess.js",
    href: "https://github.com/jhlywa/chess.js",
    note: "Move generation, legality checks and PGN parsing. BSD-2-Clause.",
  },
  {
    name: "Lichess open database",
    href: "https://database.lichess.org/",
    note: "Puzzles and opening data come from Lichess's openly licensed (CC0) databases.",
  },
];

function ResetData() {
  const [done, setDone] = useState(false);
  const onReset = () => {
    const ok = window.confirm(
      "Reset your ChessWise data on this device? Your puzzle rating, solved puzzles, opening drills and saved games will be erased. This can't be undone.",
    );
    if (!ok) return;
    resetProgress();
    setDone(true);
  };
  return (
    <div className="ab-reset">
      <button type="button" className="cw-btn cw-btn--danger cw-btn--md" onClick={onReset}>
        Reset my local data
      </button>
      <p className="ab-reset__status" role="status">
        {done ? "Your progress on this device has been reset." : ""}
      </p>
    </div>
  );
}

export default function AboutPage() {
  return (
    <article className="ab">
      <header className="ab-head">
        <div className="ab-wrap">
          <KnightMark size={56} className="ab-head__mark" />
          <h1 className="ab-title">By students. For students.</h1>
          <p className="ab-lede">
            ChessWise is a free chess coach built by a team of high school students in Virginia Beach, VA. We want anyone with a
            browser to be able to get better at chess, without paying for it and without handing over their data.
          </p>
        </div>
      </header>

      <div className="ab-wrap ab-body">
        <section aria-labelledby="ab-story">
          <h2 id="ab-story">Our story</h2>
          <p>
            ChessWise started as a high school-led startup project: a small website with a chatbot for chess tips and a board to
            play on. The idea behind it was simple. Most chess tools tell you the best move. We wanted one that helps you find it.
          </p>
          <p>
            Version 2 is a rebuild from scratch around that idea. The Stockfish engine now runs right inside your browser, and a
            coach turns its analysis into hints and explanations you can actually learn from. We dropped the accounts, the ads,
            the analytics and the third-party embeds along the way. Everything you do here stays on your device.
          </p>
        </section>

        <section aria-labelledby="ab-mission">
          <h2 id="ab-mission">Our mission</h2>
          <blockquote className="ab-quote">
            <p>
              To improve educational outcomes in chess: helping players excel and raise their ratings through hint-based coaching,
              with personalized guidance that builds the fundamentals and makes it easier for players of every level to improve.
            </p>
          </blockquote>
          <p>
            We're a high school-led project, and we build ChessWise the way we'd want to learn: patiently, one idea at a time, and
            for free.
          </p>
        </section>

        <section aria-labelledby="ab-how">
          <h2 id="ab-how">How it works</h2>
          <dl className="ab-how">
            <div>
              <dt>The engine</dt>
              <dd>
                Stockfish, one of the strongest chess engines in the world, compiled to WebAssembly. It runs in a background worker
                on your own computer, so analysis keeps going even with a weak connection.
              </dd>
            </div>
            <div>
              <dt>The coach</dt>
              <dd>
                Hand-written chess heuristics read the engine's output and spot things like forks, loose pieces and king safety.
                That becomes the four-level hint ladder and the plain-English notes in game review. There's no AI service or API
                key involved, and nothing is sent anywhere.
              </dd>
            </div>
            <div>
              <dt>Your progress</dt>
              <dd>
                Your puzzle rating, streaks, opening drills and recent games are saved in your browser's local storage. Clearing
                your browser data, or the button below, erases them.
              </dd>
            </div>
          </dl>
        </section>

        <section aria-labelledby="ab-open">
          <h2 id="ab-open">Open source</h2>
          <p>
            ChessWise is free software under the GNU General Public License v3.0. You can read, run, change and share the code.{" "}
            <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer">
              See the source on GitHub
            </a>
            .
          </p>
          <p>It stands on the work of these projects:</p>
          <ul className="ab-credits">
            {CREDITS.map((c) => (
              <li key={c.name}>
                <a href={c.href} target="_blank" rel="noopener noreferrer">
                  {c.name}
                </a>
                <span>{c.note}</span>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="ab-feedback" className="ab-feedback">
          <h2 id="ab-feedback">Tell us what to build next</h2>
          <p>
            Found a bug, got stuck, or have an idea? We read every response. The form opens in a new tab and is the only place
            ChessWise asks you for anything.
          </p>
          <a className="cw-btn cw-btn--primary cw-btn--lg" href={FEEDBACK_URL} target="_blank" rel="noopener noreferrer">
            Send feedback
            <span className="visually-hidden"> (opens in a new tab)</span>
          </a>
        </section>

        <section aria-labelledby="ab-data">
          <h2 id="ab-data">Your data</h2>
          <p>
            Want a clean slate? This erases your puzzle rating, solved puzzles, opening drills and saved games from this browser.
            Your theme setting stays.
          </p>
          <ResetData />
        </section>

        <p className="ab-back">
          <Link to="/play">Play the coach</Link>
        </p>
      </div>
    </article>
  );
}
