// STUB — owned by the shell/landing agent (nav, footer, theme toggle, mobile menu).
import { Outlet } from "react-router-dom";

export function AppLayout() {
  return (
    <main style={{ maxWidth: "var(--content-max)", margin: "0 auto", padding: "var(--space-5)" }}>
      <Outlet />
    </main>
  );
}
