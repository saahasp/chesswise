import type { HTMLAttributes } from "react";
import "./ui.css";

type Tone = "neutral" | "accent" | "success" | "warning" | "danger";
export function Badge({ tone = "neutral", className = "", ...rest }: HTMLAttributes<HTMLSpanElement> & { tone?: Tone }) {
  return <span className={`cw-badge cw-badge--${tone} ${className}`} {...rest} />;
}
