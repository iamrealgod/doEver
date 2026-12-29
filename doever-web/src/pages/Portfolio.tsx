import { lazy, Suspense, useEffect, useState } from "react";
import { Link, NavLink, Route, Routes, useLocation } from "react-router-dom";
import { projects } from "@/projects";
import type { TwinHandle } from "@/types";
import WeChatCode from "@/components/WeChatCode";
import "@/portfolio.css";
const About = lazy(() => import("@/pages/About"));
const Home = lazy(() => import("@/pages/Home"));
export default function Portfolio({ openTwin }: TwinHandle) {
  const { pathname } = useLocation();
  const [search, setSearch] = useState(false);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("全部");
  const [list, setList] = useState(false);
  const project = projects.find(
    (p) => pathname.replace(/\/$/, "") === p.path.slice(0, -1),
  );
  useEffect(() => {
    const name =
      pathname === "/about"
        ? "关于刘飞"
        : pathname === "/"
          ? "个人作品集"
          : (project?.title ?? "页面不存在");
    document.title = name + " · DoEver.";
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute(
        "content",
        pathname === "/about"
          ? "刘飞，成都全栈工程师与技术负责人。13 年软件研发经验，探索智能体协作与 AI 原生研发。"
          : "DoEver. 刘飞的个人作品集，探索 AI、设计和日常工具。",
      );
    window.scrollTo(0, 0);
  }, [pathname, project]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        e.key === "/" &&
        pathname === "/" &&
        !(e.target instanceof HTMLInputElement) &&
        !document.querySelector("dialog[open]")
      ) {
        e.preventDefault();
        setSearch(true);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [pathname]);
  return (
    <div className="folio">
      <header>
        <Link to="/">
          <picture>
            <source media="(max-width: 449px)" srcSet="/favicon.ico" />
            <img width="124" src="/logo.svg" alt="DoEver." />
          </picture>
        </Link>
        <nav>
          <NavLink to="/">作品</NavLink>
          <Link to="/kids/">儿童乐园</Link>
          <WeChatCode />
          <a
            href="https://github.com/iamrealgod/doEver"
            target="_blank"
            rel="noopener noreferrer"
          >
            GitHub
          </a>
          <Link
            to="/"
            id="search"
            aria-label="搜索作品"
            onClick={() => setSearch(true)}
          >
            <img src="/portfolio/search.svg" width="20" alt="" />
            搜索 <kbd>/</kbd>
          </Link>
        </nav>
      </header>
      <main>
        <Suspense fallback={null}>
          <Routes>
            <Route
              path="/"
              element={
                <Home
                  openTwin={openTwin}
                  {...{ search, q, setQ, category, setCategory, list, setList }}
                  close={() => {
                    setQ("");
                    setSearch(false);
                  }}
                />
              }
            />
            <Route path="/about" element={<About />} />
            <Route
              path="*"
              element={
                <div className="placeholder">
                  {project && (
                    <img src={"/portfolio/" + project.cover + ".svg"} alt="" />
                  )}
                  <h1>{project?.title ?? "404 · 页面不存在"}</h1>
                  <p>
                    {project
                      ? "功能筹备中，敬请期待。"
                      : "暂时找不到这个页面。"}
                  </p>
                  <Link className="cta" to="/">
                    返回作品 ↗
                  </Link>
                </div>
              }
            />
          </Routes>
        </Suspense>
      </main>
      <footer>
        DoEver. / 个人作品集
        <button
          onClick={() =>
            window.scrollTo({
              top: 0,
              behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
                ? "instant"
                : "smooth",
            })
          }
        >
          回到顶部 ↑
        </button>
      </footer>
    </div>
  );
}
