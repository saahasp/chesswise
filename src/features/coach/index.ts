// STUB — owned by the coach agent. Must export `coach: CoachApi`.
import type { CoachApi } from "./types";
export * from "./types";
export const coach: CoachApi = {
  getHints: () => [],
  explainMove: () => {
    throw new Error("not implemented");
  },
  describePosition: () => "",
};
