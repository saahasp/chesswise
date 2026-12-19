/** "1.e4 e5 2.Nf3 Nc6" — compact move text for cards and captions. */
export function formatMoves(moves: readonly string[], startPly = 0): string {
  return moves
    .map((san, i) => {
      const ply = startPly + i;
      if (ply % 2 === 0) return `${ply / 2 + 1}.${san}`;
      return i === 0 ? `${Math.floor(ply / 2) + 1}…${san}` : san;
    })
    .join(" ");
}
