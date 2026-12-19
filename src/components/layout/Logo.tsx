/** The ChessWise knight, redrawn as an outline SVG from the v1 logo so it scales and themes. */
export function KnightMark({ size = 28, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      strokeWidth={4.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M21 49c0-5 1.5-9 6-13l-9 .5c-4 .2-6.5-3.6-4.5-7L24 15l1-7 6.5 4.5C44 13 51 23 49.5 36c-.6 5-2.5 9-2.5 13" />
      <path d="M37 18c5 2.5 7.5 8 6.5 15" />
      <path d="M16 55h33" />
    </svg>
  );
}
