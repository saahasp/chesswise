import { Link } from "react-router-dom";
import { KnightMark } from "./Logo";
import { FEEDBACK_URL, GITHUB_URL } from "./links";

export function SiteFooter() {
  return (
    <footer className="cw-footer">
      <div className="cw-footer__inner">
        <div className="cw-footer__brand">
          <Link to="/" className="cw-brand cw-brand--footer" aria-label="ChessWise home">
            <KnightMark size={26} className="cw-brand__mark" />
            <span className="cw-brand__word">ChessWise</span>
          </Link>
          <p className="cw-footer__tagline">By students. For students.</p>
        </div>

        <ul className="cw-footer__links">
          <li>
            <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer">
              Source on GitHub
            </a>
          </li>
          <li>
            <a href={FEEDBACK_URL} target="_blank" rel="noopener noreferrer">
              Send feedback
            </a>
          </li>
          <li>
            <Link to="/about">About the project</Link>
          </li>
        </ul>

        <p className="cw-footer__fine">
          Runs entirely in your browser · Powered by Stockfish
          <br />
          Free and open source under GPL-3.0
        </p>
      </div>
    </footer>
  );
}
