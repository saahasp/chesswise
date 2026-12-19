import { lazy, Suspense, type ReactNode } from "react";
import { createBrowserRouter } from "react-router-dom";
import { AppLayout } from "./AppLayout";
import { PageLoader } from "@/components/ui/PageLoader";

const Landing = lazy(() => import("@/pages/LandingPage"));
const Play = lazy(() => import("@/features/play/PlayPage"));
const Puzzles = lazy(() => import("@/features/puzzles/PuzzlesPage"));
const Openings = lazy(() => import("@/features/openings/OpeningsPage"));
const Review = lazy(() => import("@/features/review/ReviewPage"));
const About = lazy(() => import("@/pages/AboutPage"));
const NotFound = lazy(() => import("@/pages/NotFoundPage"));

const wrap = (node: ReactNode) => <Suspense fallback={<PageLoader />}>{node}</Suspense>;

export const ROUTES = [
  { path: "/play", label: "Play" },
  { path: "/puzzles", label: "Puzzles" },
  { path: "/openings", label: "Openings" },
  { path: "/review", label: "Review" },
  { path: "/about", label: "About" },
] as const;

export const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { index: true, element: wrap(<Landing />) },
      { path: "play", element: wrap(<Play />) },
      { path: "puzzles", element: wrap(<Puzzles />) },
      { path: "openings", element: wrap(<Openings />) },
      { path: "review", element: wrap(<Review />) },
      { path: "about", element: wrap(<About />) },
      { path: "*", element: wrap(<NotFound />) },
    ],
  },
]);
