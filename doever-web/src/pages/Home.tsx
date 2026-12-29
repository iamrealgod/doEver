import { useEffect, useRef, useState } from "react";
import { ArrowDownUp, LayoutGrid, List, MessageCircleMore } from "lucide-react";
import { Link } from "react-router-dom";
import ProjectOrderDialog from "@/components/ProjectOrderDialog";
import type { GalleryProps } from "@/types";
import { galleryProjects as projects } from "@/projects";
import { resolveProjectOrder } from "@/utils/projectOrder";

const orderKey = "doever.projectOrder.v1";

function loadOrder() {
  try {
    return resolveProjectOrder(
      projects,
      JSON.parse(localStorage.getItem(orderKey) ?? "null"),
    );
  } catch {
    return projects;
  }
}

export default function Home({
  search,
  q,
  setQ,
  category,
  setCategory,
  list,
  setList,
  close,
  openTwin,
}: GalleryProps) {
  const field = useRef<HTMLInputElement>(null);
  const [order, setOrder] = useState(loadOrder);
  const [sorting, setSorting] = useState(false);
  const custom = order.some((p, i) => p !== projects[i]);

  function saveOrder(next: typeof projects) {
    if (next.every((p, i) => p === projects[i])) {
      localStorage.removeItem(orderKey);
    } else {
      localStorage.setItem(orderKey, JSON.stringify(next.map((p) => p.slug)));
    }
    setOrder(next);
  }

  useEffect(() => {
    if (search) {
      field.current?.focus();
      field.current?.scrollIntoView({ block: "center" });
    }
  }, [search]);
  const results = order.filter(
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
          <div className="gallery-actions">
            <button
              aria-label="自定义作品排序"
              aria-haspopup="dialog"
              title={custom ? "已使用自定义排序" : "自定义作品排序"}
              className={custom ? "custom-order" : ""}
              onClick={() => setSorting(true)}
            >
              <ArrowDownUp size={18} /> 排序
            </button>
            <button
              id="view"
              aria-label={list ? "切换网格视图" : "切换列表视图"}
              title={list ? "切换网格视图" : "切换列表视图"}
              onClick={() => setList(!list)}
            >
              {list ? <LayoutGrid size={20} /> : <List size={22} />}
            </button>
          </div>
        </div>
        {sorting && (
          <ProjectOrderDialog
            order={order}
            save={saveOrder}
            close={() => setSorting(false)}
          />
        )}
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
          {results.map((p) => {
            const content = (
              <>
                <div className="cover">
                  <img loading="lazy" src={p.coverSrc} alt="" />
                  <b>
                    / {p.id}
                    {!p.published && " · 筹备中"}
                  </b>
                </div>
                <div className="copy">
                  <h2>
                    <em aria-hidden="true">
                      {p.path === null ? <MessageCircleMore size={21} /> : "↗"}
                    </em>
                    {p.title}
                  </h2>
                  <p>{p.description}</p>
                </div>
              </>
            );
            return p.path === null ? (
              <button
                key={p.slug}
                type="button"
                className="card"
                aria-haspopup="dialog"
                onClick={(event) => openTwin(event.currentTarget)}
              >
                {content}
              </button>
            ) : (
              <Link key={p.slug} className="card" to={p.path}>
                {content}
              </Link>
            );
          })}
          {!results.length && <p>没有匹配的作品，请更换关键词或分类。</p>}
        </div>
      </section>
    </div>
  );
}
