import { useEffect, useId, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { KnightMark } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";
import type { Theme } from "./useTheme";

export interface NavItem {
  path: string;
  label: string;
}

export function SiteHeader({ items, theme, onToggleTheme }: { items: readonly NavItem[]; theme: Theme; onToggleTheme: () => void }) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const { pathname } = useLocation();
  const buttonRef = useRef<HTMLButtonElement>(null);

  // Close the mobile menu on navigation.
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="cw-header" data-open={open || undefined}>
      <div className="cw-header__inner">
        <Link to="/" className="cw-brand" aria-label="ChessWise home">
          <KnightMark size={30} className="cw-brand__mark" />
          <span className="cw-brand__word">ChessWise</span>
        </Link>

        <nav className="cw-nav" aria-label="Main">
          <ul id={menuId} className="cw-nav__list">
            {items.map((r) => (
              <li key={r.path}>
                <NavLink to={r.path} className="cw-nav__link">
                  {r.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="cw-header__tools">
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
          <button
            ref={buttonRef}
            type="button"
            className="cw-menu-btn"
            aria-expanded={open}
            aria-controls={menuId}
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((o) => !o)}
          >
            <span className="cw-menu-btn__bars" aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
}
