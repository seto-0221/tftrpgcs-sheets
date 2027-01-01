import React, { lazy, Suspense } from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route, Link, useLocation } from "react-router-dom";
import { useLayoutEffect } from "react";
import { Toaster } from "sonner";
import "./components/app.css";
import Home from "./pages/Home";
import Ledger from "./pages/Ledger";
import Sheet from "./pages/Sheet";
const Edit = lazy(() => import("./pages/Edit"));
const Import = lazy(() => import("./pages/Import"));
const Login = lazy(() => import("./pages/Login"));
const Legacy = lazy(() => import("./pages/Legacy"));
const Me = lazy(() => import("./pages/Me"));
const Claim = lazy(() => import("./pages/Claim"));
const Policy = lazy(() => import("./pages/Policy"));
const Party = lazy(() => import("./pages/Party"));
const Missions = lazy(() => import("./pages/Missions"));
const Card = lazy(() => import("./pages/Card"));
const MapPage = lazy(() => import("./pages/Map"));
const ScenarioPage = lazy(() => import("./pages/Scenario"));
const ScenariosPage = lazy(() => import("./pages/Scenarios"));
const ReikenPage = lazy(() => import("./pages/Reiken"));
import V2Frame from "./components/V2Frame";
import V2Loading from "@/components/V2Loading";

// 画面が変わったら先頭から見せる（# 付きの移動は除く）
function ScrollTop() {
  const { pathname, search, hash } = useLocation();
  useLayoutEffect(() => { if (!hash) window.scrollTo(0, 0); }, [pathname, search, hash]);
  return null;
}

function NotFound() {
  return (
    <V2Frame>
      <div className="wrap narrow" style={{ padding: "48px 16px 80px" }}>
        <h1 style={{ fontSize: 22, margin: "0 0 8px" }}>ページが見つかりません</h1>
        <Link className="btn press" to="/">ホームへ</Link>
      </div>
    </V2Frame>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, "")}>
      <ScrollTop />
      <Suspense fallback={<V2Loading page msg="照会端末を呼び出しています" steps={["端末を起動", "台帳に接続", "画面を展開"]} />}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/ledger" element={<Ledger />} />
        <Route path="/sheet" element={<Sheet />} />
        <Route path="/s/:id" element={<Sheet />} />
        <Route path="/edit" element={<Edit />} />
        <Route path="/import" element={<Import />} />
        <Route path="/login" element={<Login />} />
        <Route path="/me" element={<Me />} />
        <Route path="/party" element={<Party />} />
        <Route path="/missions" element={<Missions />} />
        <Route path="/card" element={<Card />} />
        <Route path="/map" element={<MapPage />} />
        <Route path="/scenario" element={<ScenarioPage />} />
        <Route path="/scenarios" element={<ScenariosPage />} />
        <Route path="/reiken" element={<ReikenPage />} />
        <Route path="/claim" element={<Claim />} />
        <Route path="/terms" element={<Policy kind="terms" />} />
        <Route path="/privacy" element={<Policy kind="privacy" />} />
        <Route path="/CharacterSheet" element={<Legacy />} />
        <Route path="/KaiSheet" element={<Legacy />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
      </Suspense>
    </BrowserRouter>
    <Toaster position="top-center" />
  </React.StrictMode>
);
