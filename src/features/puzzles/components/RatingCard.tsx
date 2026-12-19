interface Props {
  rating: number;
  delta: { value: number; seq: number } | null;
  streak: number;
  bestStreak: number;
  solved: number;
  attempted: number;
}

export function RatingCard({ rating, delta, streak, bestStreak, solved, attempted }: Props) {
  const accuracy = attempted > 0 ? Math.round((solved / attempted) * 100) : null;
  return (
    <section className="pz-rating" aria-label="Your puzzle rating">
      <div className="pz-rating__main">
        <span className="pz-eyebrow">Puzzle rating</span>
        <span className="pz-rating__value" aria-live="polite">
          {rating}
          {delta && delta.value !== 0 && (
            <span
              key={delta.seq}
              className={`pz-delta ${delta.value > 0 ? "pz-delta--up" : "pz-delta--down"}`}
              aria-label={`${delta.value > 0 ? "gained" : "lost"} ${Math.abs(delta.value)} points`}
            >
              {delta.value > 0 ? `+${delta.value}` : `−${Math.abs(delta.value)}`}
            </span>
          )}
        </span>
      </div>
      <dl className="pz-rating__stats">
        <div>
          <dt>Streak</dt>
          <dd className={streak >= 3 ? "pz-streak--hot" : undefined}>{streak}</dd>
        </div>
        <div>
          <dt>Best</dt>
          <dd>{bestStreak}</dd>
        </div>
        <div>
          <dt>Accuracy</dt>
          <dd>{accuracy == null ? "—" : `${accuracy}%`}</dd>
        </div>
      </dl>
    </section>
  );
}
