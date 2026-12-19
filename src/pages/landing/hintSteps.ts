/** Copy for the landing demo — mirrors the coach's four hint levels (idea → piece → square → move). */
export const HINT_STEPS = [
  { label: "Your move", text: "White to move. Try to spot it before asking for a hint." },
  { label: "The idea", text: "Look for a fork: one piece that can attack two things at once." },
  { label: "The piece", text: "Your knight on d5 is the piece to use." },
  { label: "The square", text: "Find a square for the knight that hits both the king and the rook." },
  { label: "The move", text: "Nc7+ forks the king on e8 and the rook on a8. The rook falls next move." },
] as const;
