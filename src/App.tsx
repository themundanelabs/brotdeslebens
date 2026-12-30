import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";

const PublicAgendaPage = lazy(() => import("./public/pages/PublicAgendaPage").then((m) => ({ default: m.PublicAgendaPage })));
const PublicMapPage = lazy(() => import("./public/pages/PublicMapPage").then((m) => ({ default: m.PublicMapPage })));

export default function App() {
  return (
    <Suspense fallback={<div />}>
      <Routes>
        <Route path="/" element={<PublicAgendaPage />} />
        <Route path="/map" element={<PublicMapPage />} />
      </Routes>
    </Suspense>
  );
}
