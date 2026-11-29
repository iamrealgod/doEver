"""自然问答回归。参考事实只传给评分步骤，不传给检索或选句模型。"""

import json
import time
from collections import Counter

import numpy as np

from knowledge import HOME, save
from natural_eval import checked_samples, sample_version
from retrieval import Index


def load_settings(idx, data):
    path = HOME / "natural-best.json"
    if path.exists():
        saved = json.loads(path.read_text())
        if saved["version"] == sample_version(idx, data):
            return saved["params"]
    return {}


def summarize(rows):
    return dict(
        n=len(rows),
        returned=sum(bool(x["answer"]) for x in rows),
        supported=sum(x["supported"] for x in rows),
        fact_match=sum(x["fact_match"] for x in rows),
        first_person=sum("我" in x["answer"] for x in rows),
        reasons=Counter(x["reason"] for x in rows if x["reason"]),
        latency_ms=np.percentile([x["ms"] for x in rows], [50, 95]).tolist(),
    )


def simulate(strategy="focused"):
    idx = Index()
    data = checked_samples(idx)
    params = load_settings(idx, data)
    by_id = {c["chunk_id"]: c for c in idx.chunks}
    rows = []
    for s in data:
        t = time.perf_counter()
        r = idx.debug(s["question"], strategy=strategy, **params)
        ms = 1000 * (time.perf_counter() - t)
        text = r.get("待审草稿", "")
        sources = [by_id[key] for key in r.get("证据", [])]
        origin = any(
            x["document_id"] in s["expected_documents"] and x["content"] in text
            for x in sources
        )
        fact = origin and all(f in text for f in s["required_facts"])
        if r.get("拒绝"):
            reason = r["拒绝"]
        elif not origin:
            reason = "来源需复核"
        elif not fact:
            reason = "未包含目标原句"
        else:
            reason = ""
        rows.append(
            dict(
                id=s["id"],
                split=s["split"],
                category=s["category"],
                answer=text,
                citations=[c["chunk_id"] for c in sources if c["content"] in text],
                ms=ms,
                supported=origin,
                fact_match=fact,
                reason=reason,
            )
        )
        if len(rows) % 10 == 0:
            print(len(rows), flush=True)
    result = dict(
        when=time.time_ns(),
        version=sample_version(idx, data),
        params=dict(**params, strategy=strategy),
        rows=rows,
        summary=summarize(rows),
        splits={
            k: summarize([r for r in rows if r["split"] == k])
            for k in ("tune", "validation", "holdout")
        },
        categories={
            k: summarize([r for r in rows if r["category"] == k])
            for k in sorted({s["category"] for s in rows})
        },
    )
    save(HOME / "simulation.json", result)
    save(HOME / f"simulation-{result['when']}.json", result)
    print(result["summary"])
    return result["summary"]


if __name__ == "__main__":
    simulate()
