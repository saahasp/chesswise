import { Button } from "@/components/ui";
import type { BatchSnapshot } from "../analysis/BatchAnalyzer";

/** Progress bar + cancel/resume for the whole-game analysis. */
export function AnalysisStatus({
  snap,
  onCancel,
  onResume,
}: {
  snap: Pick<BatchSnapshot, "status" | "done" | "total" | "error">;
  onCancel: () => void;
  onResume: () => void;
}) {
  const { status, done, total, error } = snap;
  if (total <= 1 && status !== "error") return null;
  if (status === "done") return null;
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <div className={`rv-status rv-status--${status}`} role="status" aria-live="polite">
      <div className="rv-status__row">
        <span className="rv-status__label">
          {status === "running" || status === "idle"
            ? `Analysing positions… ${done}/${total}`
            : status === "cancelled"
              ? `Analysis paused at ${done}/${total}`
              : (error ?? "Analysis failed.")}
        </span>
        {status === "running" ? (
          <Button size="sm" variant="ghost" onClick={onCancel}>
            Stop
          </Button>
        ) : (
          <Button size="sm" variant="secondary" onClick={onResume}>
            {status === "error" ? "Retry" : "Resume"}
          </Button>
        )}
      </div>
      <div
        className="rv-status__bar"
        role="progressbar"
        aria-label="Analysis progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
      >
        <div className="rv-status__fill" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
