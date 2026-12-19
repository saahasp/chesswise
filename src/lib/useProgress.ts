import { useEffect, useState } from "react";
import { getProgress, type Progress } from "./progress";

export function useProgress(): Progress {
  const [p, setP] = useState(getProgress);
  useEffect(() => {
    const on = () => setP(getProgress());
    window.addEventListener("chesswise:progress", on);
    window.addEventListener("storage", on);
    return () => {
      window.removeEventListener("chesswise:progress", on);
      window.removeEventListener("storage", on);
    };
  }, []);
  return p;
}
