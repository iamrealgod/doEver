import Twin from "@/components/Twin";
import { lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  Navigate,
  useMatch,
} from "react-router-dom";
import ErrorBoundary from "@/components/ErrorBoundary";
import { useFeedback } from "@/hooks/useFeedback";
import "./tokens.css";
import { projects } from "@/projects";
import Studio from "@/components/Studio";
const pages = import.meta.glob<{ default: React.ComponentType }>(
  "./pages/tools/*.tsx",
);
const routes = projects
  .filter((p) => p.published && p.slug !== "kids")
  .map((p) => {
    const Page = lazy(pages["./pages/tools/" + p.slug + ".tsx"]);
    if (p.slug === "agent")
      return (
        <Route
          key={p.slug}
          path={p.path}
          element={
            <Suspense fallback="加载中…">
              <Page />
            </Suspense>
          }
        />
      );
    return (
      <Route
        key={p.slug}
        path={p.path}
        element={
          <Studio key={p.slug} project={p}>
            <Suspense fallback="加载中…">
              <Page />
            </Suspense>
          </Studio>
        }
      />
    );
  });
import "./style.css";
const AgentAdmin = lazy(() => import("@/pages/agent/Admin"));
const Reader = lazy(() => import("@/pages/Reader"));
const Test = lazy(() => import("@/pages/Test"));
const Portfolio = lazy(() => import("@/pages/Portfolio"));
const Kids = lazy(() => import("@/pages/tools/kids"));
function Layout() {
  const { pending, message } = useFeedback();
  const inPark = useMatch("/kids/*");
  const oldEditor = useMatch("/pixel");
  return (
    <>
      <Routes>
        {routes}
        <Route path="/pixel" element={<Navigate replace to="/kids/pixel/" />} />
        <Route
          path="/kids/*"
          element={
            <Suspense fallback="加载中…">
              <Kids />
            </Suspense>
          }
        />
        <Route
          path="/agent/admin"
          element={
            <Suspense fallback="加载中…">
              <AgentAdmin />
            </Suspense>
          }
        />
        <Route
          path="/tts"
          element={
            <Legacy>
              <Reader />
            </Legacy>
          }
        />
        <Route
          path="/test"
          element={
            <Legacy>
              <Test />
            </Legacy>
          }
        />
        <Route
          path="*"
          element={
            <Suspense fallback={null}>
              <Portfolio />
            </Suspense>
          }
        />
      </Routes>
      {!inPark && !oldEditor && <Twin />}
      <div role="status">{pending ? "请求中…" : message}</div>
    </>
  );
}
function Legacy({ children }: { children: React.ReactNode }) {
  return (
    <div className="legacy">
      <header>
        <Link to="/">
          <img src="/logo.svg" height="36" alt="DoEver" />
        </Link>
        <Link to="/tts">文字转语音</Link>
      </header>
      <main>
        <Suspense fallback="加载中…">{children}</Suspense>
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  <ErrorBoundary>
    <BrowserRouter>
      <Layout />
    </BrowserRouter>
  </ErrorBoundary>,
);
