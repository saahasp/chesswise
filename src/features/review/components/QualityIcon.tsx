import type { MoveQuality } from "@/engine/types";
import { QUALITY_META } from "../lib/quality";

/** Round colored badge with the move-quality glyph (book gets a tiny open-book drawing). */
export function QualityIcon({ quality, size = 18, title }: { quality: MoveQuality; size?: number; title?: string }) {
  const meta = QUALITY_META[quality];
  const label = title ?? meta.label;
  return (
    <svg
      className="rv-qicon"
      width={size}
      height={size}
      viewBox="0 0 20 20"
      role="img"
      aria-label={label}
      style={{ color: meta.color }}
    >
      <title>{label}</title>
      <circle cx="10" cy="10" r="10" fill="currentColor" />
      {quality === "book" ? (
        <path
          d="M4.5 6.2c1.9-.6 3.8-.4 5.5.7 1.7-1.1 3.6-1.3 5.5-.7v7.6c-1.9-.6-3.8-.4-5.5.7-1.7-1.1-3.6-1.3-5.5-.7Z M10 6.9v7.6"
          fill="none"
          stroke="var(--on-accent)"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      ) : (
        <text
          x="10"
          y="10.5"
          textAnchor="middle"
          dominantBaseline="middle"
          fontSize={meta.glyph.length > 1 ? 10 : 12}
          fontWeight="700"
          fill="var(--on-accent)"
          fontFamily="var(--font-body)"
        >
          {meta.glyph}
        </text>
      )}
    </svg>
  );
}
