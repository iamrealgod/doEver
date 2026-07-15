import { lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route, Link } from "react-router-dom";
import ErrorBoundary from "@/components/ErrorBoundary";
import { useFeedback } from "@/hooks/useFeedback";
import "./tokens.css";
import "./style.css";
const Test = lazy(() => import("@/pages/Test"));
function Layout() {
  const { pending, message } = useFeedback();
  return (
    <>
      <Routes>
        <Route
          path="*"
          element={
            <Legacy>
              <Test />
            </Legacy>
          }
        />
      </Routes>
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
