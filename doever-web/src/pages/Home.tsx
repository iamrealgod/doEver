import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import type { GalleryProps } from "@/types";
import { projects } from "@/projects";
export default function Home({
  search,
  q,
  setQ,
  category,
  setCategory,
  list,
  setList,
  close,
}: GalleryProps) {
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (search) {
      field.current?.focus();
      field.current?.scrollIntoView({ block: "center" });
    }
  }, [search]);
  const results = projects
    .map((p, i) => ({ ...p, id: String(i + 1).padStart(3, "0") }))
    .filter(
      (p) =>
        (category === "全部" || category === p.category) &&
        [p.title, p.path, p.id, p.category, p.keywords, p.description]
          .join(" ")
          .toLowerCase()
          .includes(q.trim().toLowerCase()),
    );
  return (
    <div className="enter">
      <section className="hero">
        <div>
          <small>
            <i /> PERSONAL PROJECTS
          </small>
          <h1>
            100+ 个想法<span>.</span>
          </h1>
          <p>把日常的小灵感，做成随手可用的小工具。</p>
        </div>
        <img src="/portfolio/orbit.svg" alt="" />
      </section>
      <section id="works">
        <div className="toolbar">
          <div id="filters">
            {["全部", ...new Set(projects.map((p) => p.category))].map((c) => (
              <button
                key={c}
                aria-pressed={c === category}
                onClick={() => setCategory(c)}
              >
                {c}
              </button>
            ))}
          </div>
          <button
            id="view"
            aria-label={list ? "切换网格视图" : "切换列表视图"}
            onClick={() => setList(!list)}
          >
            {list ? "⊞" : "☰"}
          </button>
        </div>
        {search && (
          <div id="find">
            <input
              ref={field}
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") close();
              }}
              placeholder="搜索名称、分类或编号"
              aria-label="搜索名称、分类或编号"
            />
            <button onClick={close}>取消</button>
          </div>
        )}
        <div id="cards" className={list ? "list" : ""}>
          {results.map((p) => (
            <Link key={p.slug} className="card" to={p.path}>
              <div className="cover">
                <img
                  loading="lazy"
                  src={"/portfolio/" + p.cover + ".svg"}
                  alt=""
                />
                <b>
                  / {p.id}
                  {!p.published && " · 筹备中"}
                </b>
              </div>
              <div className="copy">
                <h2>
                  <em>↗</em>
                  {p.title}
                </h2>
                <p>{p.description}</p>
              </div>
            </Link>
          ))}
          {!results.length && <p>没有匹配的作品，请更换关键词或分类。</p>}
        </div>
      </section>
    </div>
  );
}
