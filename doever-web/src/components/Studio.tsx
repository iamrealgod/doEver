import { useEffect } from "react";
import { Link } from "react-router-dom";
import { projects } from "@/projects";
import "./studio.css";
export default function Studio({
  project: p,
  children,
}: {
  project: (typeof projects)[number];
  children: React.ReactNode;
}) {
  useEffect(() => {
    window.scrollTo(0, 0);
    document.querySelectorAll("meta[data-tool]").forEach((t) => t.remove());
    const entries = document.querySelectorAll("script[data-tool]");
    const title = document.title;
    document.title = p.title + " · DoEver.";
    const desc = document.querySelector<HTMLMetaElement>(
      'meta[name="description"]',
    )!;
    const prev = desc.content;
    desc.content = p.description;
    const tags = Object.entries({
      "og:title": document.title,
      "og:description": p.description,
      "og:image": location.origin + "/portfolio/" + p.cover + ".svg",
      "og:url": location.origin + p.path,
      keywords: p.keywords,
    }).map(([key, value]) => {
      const tag = document.createElement("meta");
      tag.setAttribute(key === "keywords" ? "name" : "property", key);
      tag.content = value;
      document.head.append(tag);
      return tag;
    });
    return () => {
      document.title = title;
      desc.content = prev;
      entries.forEach((t) => t.remove());
      tags.forEach((t) => t.remove());
    };
  }, [p]);
  return (
    <div className="studio">
      <nav>
        <Link to="/">
          <img width="124" src="/logo.svg" alt="DoEver." />
        </Link>
        <Link to="/">← 全部作品</Link>
      </nav>
      <main>
        <div className="intro">
          <div>
            <small>
              {String(projects.indexOf(p) + 1).padStart(3, "0")} /{" "}
              {p.slug.toUpperCase()}
            </small>
            <h1>
              {p.title}
              <span>.</span>
            </h1>
          </div>
          <p>{p.description}</p>
        </div>
        {children}
      </main>
    </div>
  );
}
