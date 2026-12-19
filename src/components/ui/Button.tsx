import type { ButtonHTMLAttributes } from "react";
import "./ui.css";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

export function Button({ variant = "secondary", size = "md", className = "", ...rest }: ButtonProps) {
  return <button className={`cw-btn cw-btn--${variant} cw-btn--${size} ${className}`} {...rest} />;
}
