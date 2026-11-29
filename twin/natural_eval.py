"""用独立的口语题比较文档召回和具体证据定位。保留集不参与参数选择。"""

import json
import os
import time
from collections import Counter

import numpy as np

from knowledge import HOME, digest, encode, save
from retrieval import Index, rewrite

BASE = {"weight": 0.65, "boost": 0.08}
GRID = [
    {},
    dict(weight=0.45),
    dict(weight=0.8),
    dict(heading_boost=0.08),
    dict(intent_boost=0.06),
    dict(graph_depth=0),
    dict(graph_depth=2),
    dict(vector_top_k=40, bm25_top_k=40, rerank_top_k=40),
    dict(rrf_k=30, vector_top_k=80, bm25_top_k=80),
    dict(rrf_k=60, heading_boost=0.07, vector_top_k=80, bm25_top_k=60),
]


def current_sample(sample, chunks):
    c = chunks.get(sample["expected_chunks"][0])
    return (
        c is not None
        and sample["expected_documents"] == [c["document_id"]]
        and c["content"] == sample["reference_answer"]
        and all(f in c["content"] for f in sample["required_facts"])
    )


def checked_samples(index):
    chunks = {x["chunk_id"]: x for x in index.chunks}
    data = json.loads((HOME / "natural.json").read_text())
    if not all(current_sample(x, chunks) for x in data):
        raise ValueError("样本来源已发生变化，需要重建口语题")
    return data


def vectors(index, data):
    qs = [rewrite(s["question"]) for s in data]
    key = digest(json.dumps([index.data["model"], qs]))
    path = HOME / "query-vectors.npz"
    if path.exists():
        with np.load(path) as old:
            if str(old["key"]) == key:
                return old["vectors"], 0.0
    start = time.perf_counter()
    mat = np.concatenate(
        [encode(qs[i : i + 16], index.data["model"]) for i in range(0, len(qs), 16)]
    )
    np.savez(path, key=key, vectors=mat)
    return mat, time.perf_counter() - start


def run(idx, data, vec, split, params):
    rows = []
    for sample, v in zip(data, vec, strict=True):
        if sample["split"] != split:
            continue
        timings = {}
        hits = idx.search(rewrite(sample["question"]), v, **params, timings=timings)
        target = sample["expected_documents"][0]
        company = idx.docs[target].get("company")
        first = hits[0]
        actual = first["document_id"]
        company_hit = idx.docs[actual].get("company")
        keys = [x["document_id"] for x in hits]
        rank = keys.index(target) + 1 if target in keys else 0
        facts = sample["required_facts"]
        covered = [any(f in x["content"] for x in hits[:5]) for f in facts]
        chunk = first["chunk_id"] in sample["expected_chunks"]
        reason = (
            "文档未召回"
            if not rank
            else "重排靠后"
            if rank > 1
            else "同文档不同段落"
            if not chunk
            else ""
        )
        rows.append(
            dict(
                id=sample["id"],
                category=sample["category"],
                rank=rank,
                reason=reason,
                top=keys,
                chunk=chunk,
                facts5=all(covered),
                wrong_company=company != company_hit
                if company and company_hit
                else None,
                wrong_project=target != actual if target.startswith("03-") else None,
                timings=timings,
            )
        )
    if not rows:
        raise ValueError("缺少分组样本")
    ranks = np.array([x["rank"] for x in rows])
    metrics = {
        "n": len(rows),
        "failures": dict(Counter(x["reason"] for x in rows if x["reason"])),
    }
    for k in [1, 3, 5, 10]:
        hit = np.mean((ranks > 0) & (ranks <= k))
        metrics[f"hit{k}"] = float(hit)
        metrics[f"precision{k}"] = float(hit / k)
    metrics["mrr"] = float(np.mean([1 / r if r else 0 for r in ranks]))
    metrics["ndcg10"] = float(np.mean([1 / np.log2(r + 1) if r else 0 for r in ranks]))
    for name in ("chunk", "facts5", "wrong_company", "wrong_project"):
        values = [r[name] for r in rows if r[name] is not None]
        metrics[name] = dict(
            count=sum(values),
            n=len(values),
            rate=sum(values) / len(values) if values else None,
        )
    metrics["category"] = {
        c: dict(n=len(group), hit5=sum(0 < x["rank"] <= 5 for x in group))
        for c in sorted({r["category"] for r in rows})
        if (group := [x for x in rows if x["category"] == c])
    }
    ms = [sum(x["timings"].values()) * 1000 for x in rows]
    metrics["ms"] = np.percentile(ms, [50, 95]).tolist()
    return dict(params=params, metrics=metrics, rows=rows)


def acceptable(old, new):
    for k in ["hit5", "hit10", "mrr"]:
        if new[k] < old[k]:
            return False
    for k in ["chunk", "facts5"]:
        if new[k]["rate"] < old[k]["rate"]:
            return False
    for k in ["wrong_company", "wrong_project"]:
        if new[k]["count"] > old[k]["count"] or new[k]["n"] < old[k]["n"]:
            return False
    return True


def sample_version(index, data):
    return digest(json.dumps([index.data, data], sort_keys=True, ensure_ascii=False))


def optimize():
    idx = Index()
    data = checked_samples(idx)
    vec, seconds = vectors(idx, data)
    version = sample_version(idx, data)
    settings = HOME / "natural-best.json"
    prior = json.loads(settings.read_text()) if settings.exists() else {}
    initial = prior["params"] if prior.get("version") == version else BASE
    trials = []
    start = time.monotonic()
    for c in ([initial] + [BASE | p for p in GRID])[
        : max(1, int(os.getenv("TWIN_TRIALS", "11")))
    ]:
        if trials and time.monotonic() - start > float(
            os.getenv("TWIN_SECONDS", "120")
        ):
            break
        if any(t["params"] == c for t in trials):
            continue
        trials.append(run(idx, data, vec, "tune", c))
    valid = [t for t in trials if acceptable(trials[0]["metrics"], t["metrics"])]
    candidate = max(
        valid,
        key=lambda t: (
            t["metrics"]["mrr"],
            t["metrics"]["chunk"]["rate"],
            t["metrics"]["facts5"]["rate"],
        ),
    )["params"]
    validation = [run(idx, data, vec, "validation", p) for p in (initial, candidate)]
    choice = (
        candidate
        if acceptable(validation[0]["metrics"], validation[1]["metrics"])
        else initial
    )
    save(settings, dict(version=version, params=choice))
    holdout = run(idx, data, vec, "holdout", choice)
    report = dict(
        run_id=time.time_ns(),
        version=version,
        embedding_seconds=seconds,
        tuning=trials,
        validation=validation,
        selected=choice,
        holdout=holdout,
    )
    save(HOME / "natural-results.json", report)
    save(HOME / f"natural-run-{report['run_id']}.json", report)
    print(len(trials), choice, holdout["metrics"])
    return report


if __name__ == "__main__":
    optimize()
