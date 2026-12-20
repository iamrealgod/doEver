"""离线审核工作区。Spring 不加载此目录。"""

import fcntl
import hashlib
import json
import os
import re
import time
import urllib.request
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np
import yaml

os.umask(0o077)
ROOT = Path(__file__).resolve().parent
HOME = ROOT / ".local"
KB_PATH = HOME / "kb-path"
KB = Path(
    os.getenv("TWIN_KB")
    or (KB_PATH.read_text(encoding="utf-8").strip() if KB_PATH.is_file() else "")
    or ROOT.parent.parent / "personal-knowledge-base"
).expanduser().resolve()
MODEL = os.getenv("TWIN_EMBED", "bge-m3")
SIZE = int(os.getenv("TWIN_SIZE", "500"))


def digest(s):
    return hashlib.sha256(s.encode()).hexdigest()


def save(path, data):
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=1))
    tmp.replace(path)


def rows(name):
    return [json.loads(x) for x in (KB / name).read_text().splitlines()]


class LocalOnly(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def ollama(endpoint, **data):
    if "cloud" in data["model"].lower():
        raise ValueError("仅允许本机模型")
    if endpoint not in {"show", "embed", "generate"}:
        raise ValueError("未知模型操作")
    if endpoint != "show":
        meta = ollama("show", model=data["model"])
        if (
            meta.get("remote_host")
            or meta.get("remote_model")
            or not meta.get("details", {}).get("format")
        ):
            raise ValueError("模型没有可验证的本地权重")
    # 禁止环境代理及重定向
    client = urllib.request.build_opener(urllib.request.ProxyHandler({}), LocalOnly())
    req = urllib.request.Request(
        "http://127.0.0.1:11434/api/" + endpoint,
        json.dumps(data).encode(),
        {"Content-Type": "application/json"},
    )
    with client.open(req, timeout=180) as r:
        return json.load(r)


def encode(texts, model=MODEL):
    return np.array(
        ollama("embed", model=model, input=texts, truncate=False)["embeddings"],
        dtype="f",
    )


unsafe = re.compile(
    r"待确认|待核|建议|推断|不确定|待补|未确认|猜测|冲突|原始记录|来源索引|证据位置|/Users/|https?://|@|密钥|密码|凭据|token|日志原文|手机号|家庭|住址|\d{9}|(?:\d+\.){3}\d+|\b[a-z0-9_-]{26,}\b|【[DEF]】",
    re.IGNORECASE,
)


def sections(body, start):
    path = []
    lines = []
    first = start
    fence = False
    for i, line in enumerate(body.splitlines(), start):
        if line.startswith("```"):
            fence = not fence
            continue
        if fence:
            continue
        match = re.match(r"^(#+)\s+(.+)", line)
        if match:
            if lines:
                yield path, first, "\n".join(lines)
            path = path[: len(match[1]) - 1] + [match[2]]
            lines = []
            continue
        line = re.sub(r"\[([^]]+)\]\([^)]+\)", r"\1", line).strip()
        if not line or unsafe.search(line) or re.match(r"^\|[-: |]+$", line):
            continue
        if lines and sum(map(len, lines)) + len(line) > SIZE:
            yield path, first, "\n".join(lines)
            lines = []
        if not lines:
            first = i
        if len(line) <= 2 * SIZE:
            lines.append(line)
    if lines:
        yield path, first, "\n".join(lines)


def ingest(full=False):
    with (HOME / "ingest.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        return _ingest(full)


def _ingest(full):
    t = time.monotonic()
    entities = {x["id"]: x for x in rows("99-maintenance/entities.jsonl")}
    graph = defaultdict(set)
    for edge in rows("99-maintenance/relations.jsonl"):
        a, b = edge["source"], edge["target"]
        graph[a].add(b)
        graph[b].add(a)
    cache_file = HOME / "parsed.json"
    parser = digest(Path(__file__).read_text() + str(SIZE))
    prior = (
        json.loads(cache_file.read_text()) if cache_file.exists() and not full else {}
    )
    cached = prior.get("items", {}) if prior.get("parser") == parser else {}
    parsed = {}
    docs = {}
    chunks = []
    seen = defaultdict(list)
    errors = {}
    for p in sorted(KB.rglob("*.md")):
        rel = str(p.relative_to(KB))
        if p.is_symlink() or not re.match(r"^(\d\d-|README.md$)", rel):
            continue
        try:
            raw = p.read_text()
            fingerprint = digest(raw)
            item = cached.get(fingerprint)
            if item is None:
                _, front, body = raw.split("---\n", 2)
                meta = yaml.safe_load(front)
                item = dict(
                    meta=meta,
                    length=len(body),
                    headings=Counter(map(len, re.findall("^#+", body, re.MULTILINE))),
                )
            meta = item["meta"]
            if not all(
                isinstance(meta.get(field), str) and meta[field]
                for field in ("id", "title", "category", "evidence_level")
            ):
                raise ValueError("文档缺少必要字段")
            parsed[fingerprint] = item
            key = meta["id"]
            if key in docs:
                raise ValueError("duplicate id")
        except Exception as e:
            errors[rel] = type(e).__name__
            continue
        entity = entities.get(key, {})
        info = {
            k: entity.get(k, "")
            for k in ("company", "role", "period", "confidence", "verification_status")
        }
        info.update(
            meta,
            source_file=rel,
            hash=fingerprint,
            length=item["length"],
            headings=item["headings"],
            related_documents=sorted(graph[key]),
            related_projects=sorted(x for x in graph[key] if x.startswith("03-")),
            chunks=0,
        )
        docs[key] = info
        if (
            meta.get("visibility") not in {"private", "internal", "public"}
            or meta.get("status") in {"revoked", "withdrawn", "archived"}
            or not re.match("^0[1-8]-", rel)
            or meta["evidence_level"]
            not in (
                "A",
                "B",
                "C",
            )
        ):
            continue
        if "blocks" not in item:
            _, front, body = raw.split("---\n", 2)
            item["blocks"] = [
                (path, line, content)
                for path, line, content in sections(body, front.count("\n") + 3)
                if len(content) >= 12 and not unsafe.search(" ".join(path))
            ]
        for path, line, content in item["blocks"]:
            h = digest(content)
            seen[h].append([rel, line])
            if len(seen[h]) > 1:
                continue
            text = " ".join(dict.fromkeys([meta["title"], *path, content]))
            category = meta["category"]
            chunks.append(
                dict(
                    document_id=key,
                    parent_id=key,
                    chunk_id=key + "-" + h[:16],
                    section_path=path,
                    source_location=line,
                    content=content,
                    content_hash=h,
                    vector_key=digest(MODEL + text),
                    text=text,
                    context_summary=meta["title"],
                    project=meta["title"] if category.startswith("03") else "",
                    content_type=category,
                    status=meta.get("status", "draft"),
                    visibility=meta["visibility"],
                    fact_type="观点" if category.startswith("08") else meta["evidence_level"],
                )
            )
            info["chunks"] += 1
    allowed = {k for k, v in docs.items() if v["chunks"]}
    for info in docs.values():
        for field in ("related_documents", "related_projects"):
            info[field] = [key for key in info[field] if key in allowed]
    if errors or not chunks:
        (HOME / "index.npz").unlink(missing_ok=True)
        (HOME / "review.json").unlink(missing_ok=True)
        cache_file.unlink(missing_ok=True)
        save(HOME / "errors.json", errors)
        raise ValueError("解析失败，检查 errors.json")
    db = HOME / "index.npz"
    old = {}
    previous_docs = {}
    if db.exists():
        with np.load(db) as data:
            previous_docs = json.loads(str(data["report"]))["documents"]
            if not full:
                old = dict(zip(data["keys"], data["vectors"]))
    removed = {
        key
        for key, doc in previous_docs.items()
        if doc["chunks"] and (key not in allowed or docs[key]["hash"] != doc["hash"])
    }
    if removed:
        # 若有移除的旧版，向量服务异常期间也不能继续查询它。
        db.unlink(missing_ok=True)
        (HOME / "review.json").unlink(missing_ok=True)
        cache_file.unlink(missing_ok=True)
    missing = [x for x in chunks if x["vector_key"] not in old]
    print(len(docs), len(chunks), len(missing), flush=True)
    for i in range(0, len(missing), 16):
        batch = missing[i : i + 16]
        for x, v in zip(batch, encode([x["text"] for x in batch]), strict=True):
            old[x["vector_key"]] = v
    keys = [x["vector_key"] for x in chunks]
    report = dict(
        model=MODEL,
        size=SIZE,
        documents=docs,
        chunks=chunks,
        duplicates=[g for g in seen.values() if len(g) > 1],
        excluded=[k for k, v in docs.items() if not v["chunks"]],
        conflicts=[k for k in docs if k.startswith("16-")],
        errors=errors,
    )
    np.savez(
        HOME / "next.npz",
        keys=keys,
        vectors=[old[k] for k in keys],
        report=json.dumps(report, ensure_ascii=False),
    )
    (HOME / "next.npz").replace(db)
    save(HOME / "review.json", report)
    save(cache_file, dict(parser=parser, items=parsed))
    (HOME / "errors.json").unlink(missing_ok=True)
    stats = dict(
        when=time.time(),
        docs=len(docs),
        chunks=len(keys),
        parsed=len(parsed.keys() - cached.keys()),
        removed=len(removed),
        embedded=len(missing),
        seconds=time.monotonic() - t,
        bytes=db.stat().st_size,
        model=MODEL,
        size=SIZE,
    )
    with (HOME / "updates.jsonl").open("a") as f:
        print(json.dumps(stats), file=f)
    return stats


if __name__ == "__main__":
    print(ingest())
