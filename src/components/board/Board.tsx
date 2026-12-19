// STUB — owned by the board agent.
import type { BoardProps } from "./types";
export function Board({ fen, className }: BoardProps) {
  return <div className={className} data-fen={fen} />;
}
