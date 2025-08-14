import { lazy, Suspense } from "react";
import { createBrowserRouter, Navigate } from "react-router-dom";
import PrimaryLoader from "@/components/partials/loaders/Primary";

const NotFound = lazy(() => import("@/components/pages/errors/NotFound"));
const Unauthorized = lazy(() => import("@/components/pages/errors/Unauthorized"));
const Lobby = lazy(() => import("@/components/pages/contents/lobby/Lobby"));
const Join = lazy(() => import("@/components/pages/contents/lobby/options/Join"));
const Create = lazy(() => import("@/components/pages/contents/lobby/options/Create"));
const Existence = lazy(() => import("@/components/pages/contents/lobby/validate/Existence"));
const Panel = lazy(() => import("@/components/pages/contents/chat-room/Panel"));

const LoaderFallback = () => (
    <div className="flex justify-center items-center h-screen w-full">
        <PrimaryLoader overlay />
    </div>
);

const routes = createBrowserRouter([
    { path: "/", element: <Suspense fallback={<LoaderFallback />}><Lobby /></Suspense> },
    { path: "/lobby/join", element: <Suspense fallback={<LoaderFallback />}><Join /></Suspense> },
    { path: "/lobby/create", element: <Suspense fallback={<LoaderFallback />}><Create /></Suspense> },
    { path: "/lobby/existence/validate", element: <Suspense fallback={<LoaderFallback />}><Existence /></Suspense> },
    { path: "/lobby/chat-room", element: <Suspense fallback={<LoaderFallback />}><Panel /></Suspense> },
    { path: "/unauthorized", element: <Suspense fallback={<LoaderFallback />}><Unauthorized /></Suspense> },
    { path: "/not-found", element: <Suspense fallback={<LoaderFallback />}><NotFound /></Suspense> },
    { path: "*", element: <Navigate to="/not-found" replace /> },
]);

export default routes;