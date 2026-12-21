import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { profile as p, contacts } from "@/profile";
import { projects } from "@/projects";
import Network from "@/components/Network";
import WeChatCode from "@/components/WeChatCode";
const Portrait = lazy(() => import("@/components/Portrait"));
const publishedCount =
  projects.filter((project) => project.published).length +
  p.experiments.filter((experiment) => experiment.published).length;

function text(items: string[]) {
  return items.map((item) => (
    <p key={item}>
      {item
        .split(
          /(日千万级|数十亿元|从零组建研发团队|一个人能够走多远|100 个以上的想法)/,
        )
        .map((v, i) => (i % 2 ? <strong key={i}>{v}</strong> : v))}
    </p>
  ));
}
function Numbers() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let frame = 0;
    const el = ref.current!,
      items = el.querySelectorAll("strong");
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const obs = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      obs.disconnect();
      const start = performance.now();
      function count(now: number) {
        const t = Math.max(0, Math.min(1, (now - start) / 1100));
        items.forEach(
          (node, i) =>
            (node.textContent = String(
              Math.round(parseInt(p.numbers[i][0]) * (1 - (1 - t) ** 3)),
            )),
        );
        if (t < 1) frame = requestAnimationFrame(count);
      }
      frame = requestAnimationFrame(count);
    });
    obs.observe(el);
    return () => {
      obs.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);
  return (
    <div className="numbers" ref={ref}>
      {p.numbers.map(([n, label, desc]) => (
        <div key={label}>
          <strong>{parseInt(n)}</strong>
          {n.includes("+") && <span>+</span>}
          <small>{label}</small>
          <p>{desc}</p>
        </div>
      ))}
    </div>
  );
}
export default function About() {
  const root = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(-1);
  useEffect(() => {
    const obs = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) =>
          e.target.classList.toggle("seen", e.isIntersecting),
        ),
      { rootMargin: "60px" },
    );
    root.current!.querySelectorAll("section").forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, []);
  return (
    <div
      className="about enter"
      ref={root}
      onPointerMove={(e) => {
        const a = (e.target as HTMLElement).closest(
          ".cta",
        ) as HTMLElement | null;
        if (
          a &&
          e.pointerType === "mouse" &&
          !matchMedia("(prefers-reduced-motion: reduce)").matches
        ) {
          const r = a.getBoundingClientRect();
          a.style.transform =
            "translate(" +
            (e.clientX - r.left - r.width / 2) * 0.06 +
            "px," +
            (e.clientY - r.top - r.height / 2) * 0.12 +
            "px)";
        }
      }}
      onPointerOut={(e) => {
        const a = (e.target as HTMLElement).closest(
          ".cta",
        ) as HTMLElement | null;
        if (a) a.style.transform = "";
      }}
    >
      <section className="intro">
        <div>
          <small>ABOUT ME</small>
          <h1>
            <b>
              你好，我是{p.name}
              <span>.</span>
            </b>
            <b>
              我和 AI 一起创造<span>.</span>
            </b>
          </h1>
          <code>{p.role}</code>
          {text(p.intro)}
          <Link className="cta" to="/">
            探索我的作品 <em>↗</em>
          </Link>
          <a className="cta outline" href="#contact">
            联系我 <em>↗</em>
          </a>
          <code>
            {p.location} {p.availability}
          </code>
        </div>
        <Suspense fallback={<div />}>
          <Portrait />
        </Suspense>
      </section>
      <Numbers />
      <section className="split">
        <div>
          <small>01 / MY STORY</small>
          <h2>
            从构建系统，
            <br />
            到创造可能<span>.</span>
          </h2>
        </div>
        <div>
          {text(p.story)}
          <p>
            于是，便有了{" "}
            <img className="word" src="/portfolio/word.svg" alt="DoEver." />
          </p>
        </div>
      </section>
      <section className="native">
        <small>02 / AI NATIVE</small>
        <h2>
          一个人，
          <br />
          也可以是一支团队<span>.</span>
        </h2>
        <code>One human. Multiple agents. Endless possibilities.</code>
        {text(p.ai)}
        <Network />
      </section>
      <section>
        <small>03 / AI EXPERIMENTS</small>
        <h2>
          我正在用 AI，
          <br />
          做一些有意思的事<span>.</span>
        </h2>
        <div className="experiments">
          {p.experiments.map((experiment, i) => (
            <div key={experiment.en}>
              <div className="cover">
                <img src={experiment.cover} alt="" />
                <b>
                  0{i + 1} / {experiment.published ? "已上线" : "探索中"}
                </b>
              </div>
              <code>{experiment.en}</code>
              <h3>{experiment.title}</h3>
              <p>{experiment.body}</p>
              <code>{experiment.tags}</code>
            </div>
          ))}
        </div>
      </section>
      <section>
        <small>04 / EXPERTISE</small>
        <h2>
          AI 之外，
          <br />
          我也懂系统如何运转<span>.</span>
        </h2>
        {p.expertise.map(([name, title, body, tags], i) => (
          <button
            className="expert"
            key={name}
            aria-expanded={open === i}
            onClick={() => setOpen(open === i ? -1 : i)}
          >
            <em>{open === i ? "−" : "+"}</em>
            <code>{name}</code>
            <strong>{title}</strong>
            {body.split("，")[0]}
            <span className="fold" aria-hidden={open !== i}>
              <span>
                {body}
                <code>{tags}</code>
              </span>
            </span>
          </button>
        ))}
      </section>
      <section className="poster">
        <small>05 / PHILOSOPHY</small>
        <h2>
          我相信，
          <br />
          未来最有创造力的人，
          <br />
          是那些懂得如何与 <span>AI</span> 协作的人.
        </h2>
        <div className="principles">
          {p.principles.map(([n, en, cn]) => (
            <div key={n}>
              <code>{n}</code>
              <strong>{en}</strong>
              <p>{cn}</p>
            </div>
          ))}
        </div>
      </section>
      <section className="split">
        <div>
          <small>06 / WHY DOEVER</small>
          <h2>
            100 个想法，
            <br />
            从第一个开始<span>.</span>
          </h2>
          <strong className="progress">
            {String(publishedCount).padStart(3, "0")} <span>/</span> 100
          </strong>
          <code>Ideas shipped.</code>
        </div>
        <div>
          {text(p.why)}
          <Link to="/" className="cta">
            查看所有作品 <em>↗</em>
          </Link>
        </div>
      </section>
      <section id="contact">
        <small>LET'S CONNECT</small>
        <h2>
          有个好想法？
          <br />
          一起把它做出来<span>.</span>
        </h2>
        <code>Let's build something extraordinary.</code>
        <p>{p.contact}</p>
        {p.wechatCode && <WeChatCode personal />}
        {Object.entries(contacts)
          .filter(([, url]) => url)
          .map(([name, url]) => (
            <a className="cta" href={url} key={name}>
              {name} <em>↗</em>
            </a>
          ))}
        <code>Designed by Liu Fei. Built with curiosity, code &amp; AI.</code>
      </section>
    </div>
  );
}
