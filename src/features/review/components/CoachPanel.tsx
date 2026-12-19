import type { ReactNode } from "react";
import { Badge } from "@/components/ui";
import type { MoveQuality } from "@/engine/types";
import { QUALITY_META } from "../lib/quality";
import { QualityIcon } from "./QualityIcon";

export interface CoachContent {
  heading: ReactNode;
  quality?: MoveQuality | null;
  body: string;
  better?: string;
  themes?: string[];
  evalBefore?: string;
  evalAfter?: string;
  pending?: boolean;
}

/** The coach's read on the move (or position) currently on the board. */
export function CoachPanel({ content, actions }: { content: CoachContent; actions?: ReactNode }) {
  const { quality, heading, body, better, themes, evalBefore, evalAfter, pending } = content;
  const meta = quality ? QUALITY_META[quality] : null;
  return (
    <section
      className="rv-coach"
      aria-live="polite"
      aria-busy={pending || undefined}
      style={meta ? { borderLeftColor: meta.color } : undefined}
    >
      <div className="rv-coach__head">
        {quality ? <QualityIcon quality={quality} size={26} /> : <span className="rv-coach__knight" aria-hidden="true">♞</span>}
        <h3 className="rv-coach__title">{heading}</h3>
        {evalBefore && evalAfter && (
          <span className="rv-coach__evals mono" title="Evaluation before → after the move (White's view)">
            {evalBefore} <span aria-hidden="true">→</span>
            <span className="visually-hidden">to</span> {evalAfter}
          </span>
        )}
      </div>
      <p className={`rv-coach__body ${pending ? "rv-coach__body--pending" : ""}`}>{body}</p>
      {better && <p className="rv-coach__better">{better}</p>}
      {themes && themes.length > 0 && (
        <div className="rv-coach__themes">
          {themes.map((t) => (
            <Badge key={t} tone="accent">
              {t}
            </Badge>
          ))}
        </div>
      )}
      {actions && <div className="rv-coach__actions">{actions}</div>}
    </section>
  );
}
