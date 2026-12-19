import { useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui";
import { Catalog } from "./components/Catalog";
import { Explorer } from "./components/Explorer";
import { OpeningStudy, type StudyMode } from "./components/OpeningStudy";
import { STUDY_BY_ID } from "./data/studySet";
import "./openings.css";

/** Pseudo-id for the free explorer (no study opening selected). */
const FREE_EXPLORER = "explorer";

/**
 * Openings: catalog → study page (explore / drill). State lives in the URL
 * (`?o=italian&mode=drill`) so every view is linkable and the back button works.
 */
export default function OpeningsPage() {
  const [params, setParams] = useSearchParams();
  const id = params.get("o");
  const mode: StudyMode = params.get("mode") === "drill" ? "drill" : "explore";
  const opening = id ? STUDY_BY_ID.get(id) : undefined;

  useEffect(() => {
    if (opening) document.title = `${opening.name} · Openings · ChessWise`;
    else if (id === FREE_EXPLORER) document.title = "Opening explorer · ChessWise";
  }, [opening, id]);

  // Moving between catalog and study pages is a "page change": start at the top.
  const prevId = useRef(id);
  useEffect(() => {
    if (prevId.current === id) return;
    prevId.current = id;
    window.scrollTo({ top: 0 });
  }, [id]);

  const go = (next: Record<string, string>) => setParams(next);
  const back = () => setParams({});

  let body;
  if (opening) {
    body = (
      <OpeningStudy
        opening={opening}
        mode={mode}
        onModeChange={(m) => setParams(m === "drill" ? { o: opening.id, mode: m } : { o: opening.id }, { replace: true })}
        onBack={back}
      />
    );
  } else if (id === FREE_EXPLORER) {
    body = (
      <div className="op-detail">
        <nav className="op-crumbs" aria-label="Breadcrumb">
          <Button variant="ghost" size="sm" onClick={back}>
            ← All openings
          </Button>
        </nav>
        <header className="op-detail__head">
          <div>
            <p className="op-eyebrow">Free explorer</p>
            <h1 className="op-detail__title">Name that opening</h1>
            <p className="op-muted">Play moves for both sides. ChessWise names the opening and shows known continuations.</p>
          </div>
        </header>
        <Explorer />
      </div>
    );
  } else if (id) {
    body = (
      <div className="op-empty">
        <h1>Opening not found</h1>
        <p>We don’t have a study page for “{id}”.</p>
        <Button variant="primary" onClick={back}>
          Browse openings
        </Button>
      </div>
    );
  } else {
    body = (
      <Catalog
        onOpen={(o, m) => go(m === "drill" ? { o, mode: "drill" } : { o })}
        onOpenExplorer={() => go({ o: FREE_EXPLORER })}
      />
    );
  }

  return <div className="op-page">{body}</div>;
}
