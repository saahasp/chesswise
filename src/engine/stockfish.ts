// STUB — owned by the engine agent.
import type { EngineApi } from "./types";
const notImpl = () => {
  throw new Error("engine not implemented");
};
export function createEngine(): EngineApi {
  return { ready: async () => {}, analyze: notImpl, botMove: notImpl, stop() {}, terminate() {} };
}
let singleton: EngineApi | null = null;
export function getEngine(): EngineApi {
  return (singleton ??= createEngine());
}
